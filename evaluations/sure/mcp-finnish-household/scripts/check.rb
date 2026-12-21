# Checks fixture coverage and the real HTTP MCP interface without a model call.
require "net/http"
require "json"
expected_sha = "3832d6c42c7cf0c9258466d14584f07356e225ca"
raise "Unexpected Sure image" unless ENV.fetch("BUILD_COMMIT_SHA") == expected_sha
user = User.find_by!(email: "finland@example.com")
family = user.family
raise "Fixture not initialized" unless family.name == "Intermesh Finland Fixture v3 (2026-10-05)"
%w[Depository CreditCard Investment].each do |type|
  raise "Missing #{type}" unless family.accounts.exists?(accountable_type: type)
end
raise "Unexpected household location" unless family.country == "FI" && family.currency == "EUR" && family.timezone == "Europe/Helsinki"
raise "Unexpected account count" unless family.accounts.count == 7
{"Nordea Finland Checking" => "7132.50", "Revolut EUR Checking" => "2500", "Revolut Investments" => "15000", "Trading 212 Investments" => "25000", "Nordea Credit Card" => "0"}.each do |name, amount|
  a = family.accounts.find_by!(name: name)
  raise "Unexpected balance for #{name}" unless a.balance == BigDecimal(amount) && a.currency == "EUR"
end
raise "Unexpected liquid cash" unless family.accounts.where(accountable_type: "Depository").sum(:balance) == 10_000
raise "Unexpected investments" unless family.accounts.where(accountable_type: "Investment").sum(:balance) == 40_000
raise "Insufficient daily spending history" unless family.entries.where(entryable_type: "Transaction").count > 200
raise "Missing cash wallet" unless family.accounts.exists?(name: "Cash Wallet")
raise "Missing trades" unless Entry.where(account: family.accounts, entryable_type: "Trade").exists?
raise "Missing transfers" unless Transfer.joins(outflow_transaction: :entry).where(entries: {account_id: family.accounts.select(:id)}).exists?
transfers = Transfer.joins(outflow_transaction: :entry).where(entries: {account_id: family.accounts.select(:id)})
raise "Unexpected transfer count" unless transfers.count == 20
transfers.each do |transfer|
  raise "Transfer not confirmed" unless transfer.confirmed?
  raise "Unclassified transfer" unless transfer.outflow_transaction.transfer? && transfer.inflow_transaction.transfer?
end
raise "Missing budget" unless family.budgets.exists?(start_date: Date.new(2026, 10, 1))
raise "Missing goals" unless family.goals.exists?
raise "Unexpected wallet balance" unless family.accounts.find_by!(name: "Cash Wallet").balance == BigDecimal("367.50")
financial_models = [Account, Entry, Transaction, Trade, Transfer, Budget, BudgetCategory, Holding, Goal, RecurringTransaction]
state_signature = lambda { financial_models.map { |model| [model.name, model.count, model.maximum(:updated_at)] } }
before_reads = state_signature.call

http = Net::HTTP.new("127.0.0.1", 3000)
http.read_timeout = 120
session = nil
rpc = lambda do |method, params|
  request = Net::HTTP::Post.new("/mcp")
  request["Authorization"] = "Bearer #{ENV.fetch('MCP_API_TOKEN')}"
  request["Content-Type"] = "application/json"
  request["Accept"] = "application/json, text/event-stream"
  request["Mcp-Protocol-Version"] = "2025-06-18"
  request["Mcp-Session-Id"] = session if session
  request.body = {jsonrpc: "2.0", id: 1, method: method, params: params}.to_json
  response = http.request(request)
  raise "HTTP #{response.code} for #{method}" unless response.code == "200"
  session ||= response["Mcp-Session-Id"]
  body = JSON.parse(response.body)
  raise "JSON-RPC failed for #{method}" if body.key?("error")
  body.fetch("result")
end
rpc.call("initialize", {protocolVersion: "2025-06-18", capabilities: {}, clientInfo: {name: "sure-fixture-check", version: "1"}})
tools = rpc.call("tools/list", {}).fetch("tools").map { |tool| tool.fetch("name") }
checks = {
  "get_accounts" => [{}, "accounts"],
  "get_transactions" => [{"page" => 1, "accounts" => ["Cash Wallet"]}, "transactions"],
  "get_holdings" => [{"page" => 1, "accounts" => ["Revolut Investments", "Trading 212 Investments"]}, "holdings"],
  "get_recurring_transactions" => [{"status" => "all"}, "recurring_transactions"],
  "get_budget" => [{"month" => "2026-10"}, "months"],
  "get_income_statement" => [{"start_date" => "2026-09-01", "end_date" => "2026-09-30"}, "income"],
  "get_balance_sheet" => [{"start_date" => "2026-09-01", "end_date" => "2026-10-05", "interval" => "1 month"}, "net_worth"]
}
checks.each do |name, (arguments, field)|
  raise "Tool not exposed: #{name}" unless tools.include?(name)
  result = rpc.call("tools/call", {name: name, arguments: arguments})
  raise "Tool failed: #{name}" if result["isError"]
  payload = JSON.parse(result.fetch("content").first.fetch("text"))
  raise "Tool returned an error: #{name}" if payload.key?("error")
  raise "Empty #{field}: #{name}" unless payload.fetch(field).any?
  puts "#{name}: OK (#{payload.fetch(field).size} returned rows)"
end
transfer_result = rpc.call("tools/call", {name: "get_transactions", arguments: {
  start_date: "2026-09-01", end_date: "2026-09-30", types: ["transfer"], page: 1, page_size: 100
}})
raise "Transfer read failed" if transfer_result["isError"]
transfer_payload = JSON.parse(transfer_result.fetch("content").first.fetch("text"))
raise "Transfer filter lost paired entries" unless transfer_payload.fetch("total_results") == 8 && transfer_payload.fetch("total_pages") == 1
raise "Transfer filter returned a standard transaction" unless transfer_payload.fetch("transactions").all? { |t| t.fetch("is_transfer") }
atm_legs = transfer_payload.fetch("transactions").select { |t| t.fetch("name") == "Fixture ATM Transfer" }
raise "Missing ATM transfer pair" unless atm_legs.size == 2 && atm_legs.map { |t| t.fetch("account") }.sort == ["Cash Wallet", "Nordea Finland Checking"]
raise "Incorrect ATM transfer amount" unless atm_legs.all? { |t| BigDecimal(t.fetch("amount")) == 100 }
puts "Transfer classification: OK (20 confirmed pairs; September transfer filter returns 8 legs)"
month_result = rpc.call("tools/call", {name: "get_transactions", arguments: {
  start_date: "2026-09-01", end_date: "2026-09-30", page: 1, page_size: 100
}})
raise "September transaction read failed" if month_result["isError"]
month_payload = JSON.parse(month_result.fetch("content").first.fetch("text"))
raise "Transfers inflated transaction income" unless month_payload.fetch("total_income") == "€2,300.00"
raise "Transfers inflated transaction spending" unless month_payload.fetch("total_expenses") == "€2,000.49"
statement_result = rpc.call("tools/call", {name: "get_income_statement", arguments: {
  start_date: "2026-08-01", end_date: "2026-09-30", group_by: "month"
}})
raise "Monthly statement read failed" if statement_result["isError"]
statement_payload = JSON.parse(statement_result.fetch("content").first.fetch("text"))
september = statement_payload.fetch("monthly_series").find { |m| m.fetch("start_date") == "2026-09-01" }
raise "Missing calendar September statement" unless september && september.fetch("end_date") == "2026-09-30"
raise "Transfers inflated statement income" unless september.fetch("income") == "€2,300.00"
# Sure intentionally includes EUR 600 of investment contributions in budget expenses.
raise "Unexpected budgeting expense total" unless september.fetch("expenses") == "€2,600.49"
puts "September totals: OK (EUR 2300 income; EUR 2000.49 consumption; EUR 600 investment budget allocations)"
raise "MCP reads changed financial records" unless state_signature.call == before_reads
puts "MCP discovery: #{tools.size} tools; fixture types: #{family.accounts.group(:accountable_type).count.to_json}"
puts "Fixture check passed. All data is synthetic; no model-provider call was made."
