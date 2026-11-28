# frozen_string_literal: true

# `DS::IconPicker` is a shared, searchable lucide-icon grid.
#
# `method` is a parameter because the backing columns can differ:
# for now `categories.lucide_icon` and `goals.icon`.
class DS::IconPicker < DesignSystemComponent
  attr_reader :form, :method, :icon_groups, :placeholder

  def initialize(form:, method:, icons: [], groups: nil, placeholder: nil)
    @form = form
    @method = method
    @icon_groups = groups || { nil => icons.index_with { nil } }
    @placeholder = placeholder || I18n.t("ds.icon_picker.search_placeholder")
  end

  def icon_label(icon_name, keywords, group)
    asset_label = Category::IcostIconCatalog.label(icon_name, group: group)
    if asset_label
      asset_label
    elsif I18n.locale.to_s.start_with?("zh") && keywords.present?
      keywords.split.first
    else
      icon_name.tr("-", " ").humanize
    end
  end

  def group_label(group)
    Category::IcostIconCatalog.group_label(group) || I18n.t("ds.icon_picker.groups.#{group}")
  end

  def grouped?
    !icon_groups.key?(nil)
  end

  def initial_group
    return icon_groups.keys.first if form.object.new_record?

    selected_icon_group || icon_groups.keys.first
  end

  def selected_icon
    form.object.public_send(method)
  end

  def selected_icon_group
    icon_groups.find { |_, icons| icons.key?(Category::IcostIconCatalog.display_key(selected_icon)) }&.first
  end
end
