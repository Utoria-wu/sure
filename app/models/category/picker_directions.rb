# A missing or mixed history leaves a category available on both tabs.
class Category::PickerDirections
  def self.for(categories, user:)
    history = user.family.transactions.merge(Account.accessible_by(user))
      .where(transfer_id: nil).where.not(category_id: nil).where.not(entries: { amount: 0 })
      .reorder(nil).distinct.pluck(:category_id, Arel.sql("entries.amount < 0"))
      .group_by(&:first).transform_values { |rows| rows.map(&:last) }

    Category::Group.for(categories).each_with_object({}) do |group, result|
      members = [ group.category, *group.subcategories ]
      group_directions = members.flat_map { |category| history.fetch(category.id, []) }.uniq
      members.each do |category|
        directions = history.fetch(category.id, group_directions)
        result[category.id] = directions.first ? "inflow" : "outflow" if directions.size == 1
      end
    end
  end
end
