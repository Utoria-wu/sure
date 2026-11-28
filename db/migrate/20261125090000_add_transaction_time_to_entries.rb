class AddTransactionTimeToEntries < ActiveRecord::Migration[8.1]
  def change
    add_column :entries, :transaction_time, :string, limit: 5
  end
end
