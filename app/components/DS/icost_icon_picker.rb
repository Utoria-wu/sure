class DS::IcostIconPicker < DesignSystemComponent
  attr_reader :form

  def initialize(form:)
    @form = form
  end

  def groups
    Category::IcostIconCatalog.linear_groups.map do |key, group|
      icons = group.fetch("icons").map do |icon|
        icon_key = icon.fetch("key")
        label = Category::IcostIconCatalog.label(icon_key, group: key)
        keywords = (icon.fetch("localized_names").values.uniq - [ label ]).join(" ")
        [ icon_key, label, keywords, Category::IcostIconCatalog.asset(icon_key) ]
      end
      [ key, Category::IcostIconCatalog.group_label(key), icons ]
    end
  end

  def selected_group
    selected = Category::IcostIconCatalog.display_key(form.object.lucide_icon)
    Category::IcostIconCatalog.groups.find { |_, icons| icons.key?(selected) }&.first
  end

  def initial_group
    (selected_group unless form.object.new_record?) || Category::IcostIconCatalog.linear_groups.keys.first
  end
end
