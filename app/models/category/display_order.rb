# Each user can prioritize the same category differently for income and expense.
class Category::DisplayOrder
  NATURES = %w[outflow inflow].freeze
  KEY = "category_order"

  def initialize(user, categories)
    @user = user
    @categories = categories
    @groups = Category::Group.for(categories)
  end

  def groups(nature, filter: true)
    ordered(@groups.map(&:category), nature, "roots").filter_map do |root|
      group = groups_by_id.fetch(root.id)
      children = ordered(group.subcategories, nature, root.id)
      if filter
        children = children.select { |child| eligible?(child, nature) }
        next unless children.any? || eligible?(root, nature)
      end
      Category::Group.new(root, children)
    end
  end

  def picker_orders
    return {} if preferences.empty?

    NATURES.index_with do |nature|
      groups(nature, filter: false).flat_map { |group| [ group.category.id, *group.subcategories.map(&:id) ] }
    end
  end

  def save(nature, parent_id, ids)
    return false unless NATURES.include?(nature) && ids.is_a?(Array) && ids.all?(String)

    list = groups(nature)
    members = parent_id ? list.find { |group| group.category.id == parent_id }&.subcategories : list.map(&:category)
    return false unless members && ids.sort == members.map(&:id).sort

    @user.with_locked_preferences do |prefs|
      by_nature = (prefs[KEY] ||= {})
      (by_nature[nature] ||= {})[parent_id || "roots"] = ids
    end
  end

  private
    def groups_by_id
      @groups_by_id ||= @groups.index_by { |group| group.category.id }
    end

    def eligible?(category, nature)
      @directions ||= Category::PickerDirections.for(@categories, user: @user)
      !@directions.key?(category.id) || @directions[category.id] == nature
    end

    def preferences
      @user.preferences&.fetch(KEY, {}) || {}
    end

    def ordered(categories, nature, scope)
      ids = preferences.dig(nature, scope)
      return categories if ids.blank?

      by_id = categories.index_by(&:id)
      ids.filter_map { |id| by_id.delete(id) } + by_id.values
    end
end
