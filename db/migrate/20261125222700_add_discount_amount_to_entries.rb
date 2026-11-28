class AddDiscountAmountToEntries < ActiveRecord::Migration[8.1]
  def change
    add_column :entries, :discount_amount, :decimal, precision: 19, scale: 4
  end
end
