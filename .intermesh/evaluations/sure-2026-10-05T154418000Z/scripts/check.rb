# Checks fixture coverage and the real HTTP MCP interface without a model call.
require "net/http"
require "json"
expected_sha = "eb34c06f0e90e9490575d8892a0633564b87a79b"
raise "Unexpected Sure image" unless ENV.fetch("BUILD_COMMIT_SHA") == expected_sha
user = User.find_by!(email: "user@example.com")
family = user.family
raise "Fixture not initialized" unless family.name == "Intermesh Sure Fixture v1 (2026-10-05)"
%w[Depository CreditCard Investment Loan Crypto Property Vehicle].each do |type|
  raise "Missing #{type}" unless family.accounts.exists?(accountable_type: type)
end
raise "Missing cash wallet" unless family.accounts.exists?(name: "Cash Wallet")
raise "Missing trades" unless Entry.where(account: family.accounts, entryable_type: "Trade").exists?
raise "Missing transfers" unless Transfer.joins(outflow_transaction: :entry).where(entries: {account_id: family.accounts.select(:id)}).exists?
raise "Missing budget" unless family.budgets.exists?(start_date: Date.new(2026, 10, 1))
raise "Missing goals" unless family.goals.exists?
raise "Unexpected wallet balance" unless family.accounts.find_by!(name: "Cash Wallet").balance == BigDecimal("367.50")
financial_models = [Account, Entry, Transaction, Budget, BudgetCategory, Holding, Goal, RecurringTransaction]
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
  "get_holdings" => [{"page" => 1, "accounts" => ["Charles Schwab Brokerage"]}, "holdings"],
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
raise "MCP reads changed financial records" unless state_signature.call == before_reads
puts "MCP discovery: #{tools.size} tools; fixture types: #{family.accounts.group(:accountable_type).count.to_json}"
puts "Fixture check passed. All data is synthetic; no model-provider call was made."
