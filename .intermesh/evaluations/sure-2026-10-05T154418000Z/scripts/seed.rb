# This script runs inside the pinned Sure image through `rails runner`.
require "active_support/testing/time_helpers"
require "bigdecimal"
include ActiveSupport::Testing::TimeHelpers

COMMIT = "eb34c06f0e90e9490575d8892a0633564b87a79b".freeze
FIXTURE_NAME = "Intermesh Sure Fixture v1 (2026-10-05)".freeze
DATE = Date.new(2026, 10, 5)
raise "Unexpected Sure image" unless ENV.fetch("BUILD_COMMIT_SHA") == COMMIT
raise "Only the disposable sure_eval database may be seeded" unless ENV.fetch("POSTGRES_DB") == "sure_eval"
raise "Only self-hosted mode is supported" unless ENV["SELF_HOSTED"] == "true"

if Family.exists?
  unless Family.count == 1 && Family.first.name == FIXTURE_NAME && User.exists?(email: "user@example.com")
    raise "Database is not an initialized Sure fixture. Use the documented destroy command to recreate this disposable stack."
  end
  puts "SURE_FIXTURE_EXISTS: use reset to restore the saved baseline."
  exit
end

raise "A baseline already exists for a missing database; use destroy --yes then setup" if ENV["SURE_BASELINE_EXISTS"] == "1"

# MCP uses its own bearer token, so no demo web API key is needed or printed.
class IntermeshFixtureGenerator < Demo::Generator
  private
    def create_monitoring_api_key!(_family); end

    # Every synthetic transfer is already explicitly paired by the generator.
    # Materialize its balances/holdings without live market imports or a costly,
    # heuristic search for additional transfer pairs across the full history.
    def sync_family_accounts!(family)
      family.accounts.each do |account|
        Balance::Materializer.new(account, strategy: account.linked? ? :reverse : :forward).materialize_balances
      end
    end
end

travel_to(Time.zone.local(2026, 10, 5, 12, 0, 0)) do
  ActiveRecord::Base.transaction do
    # Synthetic daily prices/rates prevent fixtures depending on market providers.
    securities = [
      ["VTI", "Vanguard Total Stock Market ETF", 200],
      ["VXUS", "Vanguard Total International Stock ETF", 60],
      ["BND", "Vanguard Total Bond Market ETF", 80]
    ].map do |ticker, name, price|
      security = Security.create!(ticker: ticker, name: name, country_code: "US", offline: true)
      rows = (DATE.prev_year(12)..DATE).map do |date|
        { security_id: security.id, date: date, price: price, currency: "USD", created_at: Time.current, updated_at: Time.current }
      end
      Security::Price.insert_all!(rows)
      security
    end
    raise "Missing synthetic securities" unless securities.size == 3
    rates = { "USD" => BigDecimal("1"), "EUR" => BigDecimal("1.1"), "GBP" => BigDecimal("1.3") }
    rates.each do |from, from_rate|
      rates.each do |to, to_rate|
        next if from == to
        ExchangeRate.insert_all!((DATE.prev_year(12)..DATE).map do |date|
          { from_currency: from, to_currency: to, date: date, rate: from_rate / to_rate, created_at: Time.current, updated_at: Time.current }
        end)
      end
    end

    IntermeshFixtureGenerator.new(seed: 42).generate_default_data!(skip_clear: true)
    user = User.find_by!(email: "user@example.com")
    family = user.family
    # Enable preview discovery for bills and the statement vault; no provider keys.
    user.update!(preferences: user.preferences.merge("preview_features_enabled" => true))
    checking = family.accounts.find_by!(name: "Chase Premier Checking")
    card = family.accounts.find_by!(name: "Amex Gold Card")
    cash = family.accounts.create!(name: "Cash Wallet", owner: user, currency: "USD", balance: 0,
      accountable: Depository.new(subtype: "cash"))
    result = Account::OpeningBalanceManager.new(cash).set_opening_balance(balance: 300, date: DATE - 30)
    raise result.error unless result.success?
    groceries = family.categories.find_by!(name: "Groceries")
    travel = family.categories.find_by!(name: "Travel")
    tag = family.tags.create!(name: "Reimbursable", color: "#2563eb")
    [[cash, 24.50, "Cash Farmers Market", groceries, 5],
     [cash, 8, "Cash Coffee", family.categories.find_by!(name: "Coffee & Takeout"), 4],
     [card, 125, "Fixture Business Dinner", family.categories.find_by!(name: "Restaurants"), 3],
     [card, -42.75, "Fixture Airline Refund", travel, 2]].each do |account, amount, name, category, days_ago|
      entry = account.entries.create!(entryable: Transaction.new(category: category), amount: amount,
        name: name, currency: "USD", date: DATE - days_ago)
      entry.entryable.tags << tag if name == "Fixture Business Dinner"
    end
    outflow = checking.entries.create!(entryable: Transaction.new, amount: 100, name: "Fixture ATM Transfer", currency: "USD", date: DATE - 7)
    inflow = cash.entries.create!(entryable: Transaction.new, amount: -100, name: "Fixture ATM Transfer", currency: "USD", date: DATE - 7)
    Transfer.create!(inflow_transaction: inflow.entryable, outflow_transaction: outflow.entryable)
    family.accounts.create!(name: "Empty Investment Account", owner: user, currency: "USD", balance: 0, accountable: Investment.new)

    # Include active, variable, cancelled and income records for recurring queries.
    [["Fixture Netflix", 15.99, "subscription", "active", card, 10],
     ["Fixture Electricity", 85, "bill", "active", checking, 12],
     ["Fixture Salary", -3500, "income", "active", checking, 15],
     ["Fixture Cancelled Gym", 45, "subscription", "inactive", checking, 20]].each do |name, amount, type, status, account, day|
      recurring = family.recurring_transactions.create!(name: name, amount: amount, currency: "USD", bill_type: type,
        status: status, account: account, manual: true, expected_day_of_month: day, anchor_date: DATE.beginning_of_month,
        last_occurrence_date: DATE.prev_month.change(day: day), next_expected_date: DATE.change(day: day), occurrence_count: 12)
      recurring.update!(expected_amount_min: 65, expected_amount_max: 110, expected_amount_avg: 85) if name == "Fixture Electricity"
    end
    [checking, cash, card].each { |account| Balance::Materializer.new(account, strategy: :forward).materialize_balances }
    family.update!(name: FIXTURE_NAME)
    puts "SURE_FIXTURE_CREATED: seeded #{family.accounts.count} accounts, #{Entry.where(account: family.accounts).count} entries, #{family.recurring_transactions.count} recurring items."
  end
end
