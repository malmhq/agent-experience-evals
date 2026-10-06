# Runs inside the pinned Sure image through Rails runner; all records are synthetic.
require "active_support/testing/time_helpers"
require "bigdecimal"
include ActiveSupport::Testing::TimeHelpers

COMMIT = "3832d6c42c7cf0c9258466d14584f07356e225ca".freeze
FIXTURE_NAME = "Intermesh Finland Fixture v3 (2026-10-05)".freeze
DATE = Date.new(2026, 10, 5)
START = Date.new(2026, 4, 1)
raise "Unexpected Sure image" unless ENV.fetch("BUILD_COMMIT_SHA") == COMMIT
raise "Only the disposable sure_eval database may be seeded" unless ENV.fetch("POSTGRES_DB") == "sure_eval"
raise "Only self-hosted mode is supported" unless ENV["SELF_HOSTED"] == "true"
if Family.exists?
  unless Family.count == 1 && Family.first.name == FIXTURE_NAME && User.exists?(email: "finland@example.com")
    raise "Different fixture version: destroy this disposable stack and run setup to recreate its baseline."
  end
  puts "SURE_FIXTURE_EXISTS: use reset to restore the saved baseline."
  exit
end
raise "A baseline already exists for a missing database; use destroy --yes then setup" if ENV["SURE_BASELINE_EXISTS"] == "1"

def purchase(account, amount, name, category, date)
  account.entries.create!(entryable: Transaction.new(category: category), amount: amount,
    name: name, currency: "EUR", date: date)
end

def move_money(from, to, amount, name, date)
  # Use Sure's application service so both legs get the correct transaction kind.
  transfer = Transfer::Creator.new(family: from.family, source_account_id: from.id,
    destination_account_id: to.id, amount: amount, date: date).create
  # Retain the stable synthetic descriptions used by the evaluation.
  transfer.outflow_transaction.entry.update!(name: name)
  transfer.inflow_transaction.entry.update!(name: name)
  raise "Unclassified transfer" unless transfer.outflow_transaction.transfer? && transfer.inflow_transaction.transfer?
  transfer
end

def opening(account, amount)
  result = Account::OpeningBalanceManager.new(account).set_opening_balance(balance: amount, date: START - 1)
  raise result.error unless result.success?
end

def buy(account, security, quantity, price, date)
  # A buy spends cash (positive entry amount) and adds shares (positive quantity).
  account.entries.create!(entryable: Trade.new(security: security, qty: quantity, price: price, currency: "EUR"),
    amount: quantity * price, name: "Buy #{security.ticker}", currency: "EUR", date: date)
end

travel_to(Time.zone.local(2026, 10, 5, 12, 0, 0)) do
  ActiveRecord::Base.transaction do
    family = Family.create!(name: FIXTURE_NAME, currency: "EUR", locale: "en", country: "FI",
      timezone: "Europe/Helsinki", date_format: "%d.%m.%Y")
    user = family.users.create!(email: "finland@example.com", first_name: "Aino", last_name: "Virtanen",
      role: "admin", password: "Password1!", onboarded_at: Time.current,
      preferences: { "preview_features_enabled" => true })
    family.users.create!(email: "partner_finland@example.com", first_name: "Mika", last_name: "Virtanen",
      role: "member", password: "Password1!", onboarded_at: Time.current)

    categories = %w[Groceries Coffee Restaurants Transport Rent Electricity Phone Shopping Health Subscriptions Salary].to_h do |name|
      [name, family.categories.create!(name: name, color: "#2563eb")]
    end
    account = lambda do |name, institution, accountable|
      family.accounts.create!(name: name, institution_name: institution, owner: user,
        currency: "EUR", balance: 0, accountable: accountable)
    end
    nordea = account.call("Nordea Finland Checking", "Nordea (synthetic)", Depository.new(subtype: "checking"))
    revolut = account.call("Revolut EUR Checking", "Revolut (synthetic)", Depository.new(subtype: "checking"))
    rev_invest = account.call("Revolut Investments", "Revolut (synthetic)", Investment.new)
    t212 = account.call("Trading 212 Investments", "Trading 212 (synthetic)", Investment.new)
    wallet = account.call("Cash Wallet", "Manual cash", Depository.new(subtype: "cash"))
    card = account.call("Nordea Credit Card", "Nordea (synthetic)", CreditCard.new)
    account.call("Empty Investment Account", "Manual portfolio", Investment.new)

    # Fictional securities avoid suggesting these are real quoted products/prices.
    world = Security.create!(ticker: "FIXWORLD", name: "Synthetic Global Equity Fund", country_code: "FI", offline: true)
    bonds = Security.create!(ticker: "FIXBOND", name: "Synthetic Euro Bond Fund", country_code: "FI", offline: true)
    [[world, 100], [bonds, 50]].each do |security, price|
      Security::Price.insert_all!((START - 1..DATE).map do |date|
        {security_id: security.id, date: date, price: price, currency: "EUR", created_at: Time.current, updated_at: Time.current}
      end)
    end
    opening(rev_invest, 13_200)
    opening(t212, 23_200)
    buy(rev_invest, world, 132, 100, START)
    buy(t212, world, 182, 100, START)
    buy(t212, bonds, 100, 50, START)

    rng = Random.new(42)
    (START..DATE).each do |date|
      # Familiar Helsinki merchants are illustrative descriptions, not actual bank feeds.
      if date.wday.between?(1, 5)
        purchase(revolut, BigDecimal(rng.rand(350..650).to_s) / 100,
          ["Robert's Coffee Helsinki", "Espresso House Helsinki", "Cafe Regatta"].sample(random: rng), categories["Coffee"], date)
      end
      if (date - START).to_i % 3 == 0
        purchase(nordea, BigDecimal(rng.rand(2500..7000).to_s) / 100,
          ["S-market Helsinki", "K-Market Helsinki", "Lidl Helsinki", "Prisma Helsinki"].sample(random: rng), categories["Groceries"], date)
      end
      if date.wday == 5
        purchase(revolut, BigDecimal(rng.rand(1800..3800).to_s) / 100,
          ["Lunch Helsinki", "Wolt Helsinki", "Local Restaurant Helsinki"].sample(random: rng), categories["Restaurants"], date)
      end
      if date.day == 1
        purchase(nordea, 950, "Helsinki Apartment Rent", categories["Rent"], date)
        purchase(nordea, 72, "HSL Transit Pass", categories["Transport"], date)
        if date < Date.new(2026, 10, 1)
          move_money(nordea, revolut, 400, "Nordea to Revolut Monthly Top-up", date)
          [[rev_invest, "Revolut"], [t212, "Trading 212"]].each do |investment, provider|
            move_money(nordea, investment, 300, "Monthly Investment Transfer to #{provider}", date)
            buy(investment, world, 3, 100, date)
          end
        end
      end
      purchase(revolut, BigDecimal("13.99"), "Fixture Netflix", categories["Subscriptions"], date) if date.day == 10
      purchase(nordea, rng.rand(65..110), "Helen Electricity", categories["Electricity"], date) if date.day == 12
      purchase(nordea, BigDecimal("24.90"), "Elisa Mobile Plan", categories["Phone"], date) if date.day == 15
      purchase(revolut, rng.rand(35..85), "Stockmann Household Shopping", categories["Shopping"], date) if date.day == 18
      purchase(nordea, rng.rand(12..35), "Yliopiston Apteekki", categories["Health"], date) if date.day == 20
      purchase(nordea, -2300, "Helsinki Employer Salary", categories["Salary"], date) if date.day == 25
    end

    purchase(wallet, BigDecimal("24.50"), "Kauppatori Cash Groceries", categories["Groceries"], DATE - 5)
    purchase(wallet, 8, "Cash Coffee", categories["Coffee"], DATE - 4)
    move_money(nordea, wallet, 100, "Fixture ATM Transfer", DATE - 7)
    dinner = purchase(card, 125, "Fixture Business Dinner", categories["Restaurants"], DATE - 3)
    dinner.entryable.tags << family.tags.create!(name: "Reimbursable", color: "#2563eb")
    purchase(card, BigDecimal("-42.75"), "Fixture Airline Refund", categories["Shopping"], DATE - 2)
    move_money(nordea, card, BigDecimal("82.25"), "Nordea Credit Card Payment", DATE - 1)

    # Derive starting cash from the ledger to reach the requested closing totals.
    # No artificial end-of-history balance adjustment or income is inserted.
    [[nordea, BigDecimal("7132.50")], [revolut, BigDecimal("2500")], [wallet, BigDecimal("367.50")]].each do |cash_account, target|
      opening(cash_account, target + cash_account.entries.sum(:amount))
    end
    opening(card, 0)
    family.accounts.each { |a| Balance::Materializer.new(a, strategy: :forward).materialize_balances }
    raise "Unexpected cash total" unless family.accounts.where(accountable_type: "Depository").sum(:balance) == 10_000
    raise "Unexpected investment total" unless family.accounts.where(accountable_type: "Investment").sum(:balance) == 40_000
    raise "Investment cash must be fully invested" unless [rev_invest, t212].all? { |a| a.reload.cash_balance.zero? }
    raise "Unexpected card debt" unless card.reload.balance.zero?
    raise "Overdrawn sample checking history" if Balance.where(account: [nordea, revolut, wallet]).where("end_cash_balance < 0").exists?

    [["Fixture Netflix", "13.99", "subscription", "active", revolut, 10],
     ["Fixture Electricity", "85", "bill", "active", nordea, 12],
     ["Fixture Salary", "-2300", "income", "active", nordea, 25],
     ["Fixture Cancelled Gym", "35", "subscription", "inactive", revolut, 20]].each do |name, amount, type, status, a, day|
      item = family.recurring_transactions.create!(name: name, amount: BigDecimal(amount), currency: "EUR", bill_type: type,
        status: status, account: a, manual: true, expected_day_of_month: day, anchor_date: DATE.beginning_of_month,
        last_occurrence_date: status == "inactive" ? Date.new(2026, 7, 20) : DATE.prev_month.change(day: day),
        next_expected_date: DATE.change(day: day), occurrence_count: 6)
      item.update!(expected_amount_min: 65, expected_amount_max: 110, expected_amount_avg: 85) if name == "Fixture Electricity"
    end
    budget = family.budgets.create!(start_date: DATE.beginning_of_month, end_date: DATE.end_of_month,
      currency: "EUR", expected_income: 2300, budgeted_spending: 0)
    {"Groceries" => 450, "Coffee" => 110, "Restaurants" => 160, "Transport" => 72, "Rent" => 950,
     "Electricity" => 110, "Phone" => 25, "Shopping" => 100, "Health" => 40, "Subscriptions" => 50}.each do |name, amount|
      budget.budget_categories.create!(category: categories.fetch(name), budgeted_spending: amount, currency: "EUR")
    end
    budget.update!(budgeted_spending: budget.budget_categories.sum(:budgeted_spending))
    goal = family.goals.new(name: "Finland Emergency Fund", target_amount: 10_000, currency: "EUR", color: "#2563eb")
    goal.goal_accounts.build(account: nordea, allocated_amount: 1000)
    goal.save!
    puts "SURE_FIXTURE_CREATED: Finnish household with #{family.accounts.count} accounts, #{family.entries.count} entries, EUR 10000 cash and EUR 40000 investments."
  end
end
