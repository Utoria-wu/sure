class Category::IcostIconCatalog
  ASSET_PATH = "/icost-category-icons/".freeze

  class << self
    def entries
      @entries ||= begin
        index = Rails.root.join("config/icost_category_icons.json")
        index.file? ? JSON.parse(index.read).freeze : {}.freeze
      end
    end

    def default_icon
      linear_groups.values.flat_map { |group| group.fetch("icons") }
                   .find { |icon| icon.fetch("title_key") == "其他支出" }
                   &.fetch("key")
    end

    def groups
      @groups ||= linear_groups.transform_values do |group|
        group.fetch("icons").to_h do |icon|
          [ icon.fetch("key"), icon.fetch("localized_names").values.uniq.join(" ") ]
        end
      end
    end

    def group_label(group)
      names = linear_groups.dig(group, "localized_names")
      local_name(names) if names
    end

    def linear_groups
      @linear_groups ||= begin
        index = Rails.root.join("config/icost_linear_catalog.json")
        if index.file?
          JSON.parse(index.read).index_by { |group| group.fetch("name_key") }.freeze
        else
          {}.freeze
        end
      end
    end

    def display_key(key)
      return key unless key.to_s.start_with?("icost-")

      entry = entries[key]
      return key unless entry && entry.fetch("style") == "color"

      source = entry.fetch("source").delete_prefix("color_")
      line_keys_by_stem.fetch(File.basename(source, ".*"), key)
    end

    def asset(key)
      return unless key.start_with?("icost-")

      entry = entries[key]
      ASSET_PATH + entry.fetch("file") if entry
    end

    def line?(key)
      entries.dig(key, "style") == "line"
    end

    def label(key, group:)
      @labels ||= linear_groups.transform_values do |item|
        item.fetch("icons").to_h { |icon| [ icon.fetch("key"), icon.fetch("localized_names") ] }
      end
      names = @labels.dig(group, key)
      local_name(names) if names
    end

    private
      def local_name(names)
        locale = I18n.locale.to_s
        key = { "zh-CN" => "zh-Hans", "zh-TW" => "zh-Hant" }.fetch(locale, locale)
        names[key] || names.fetch("en")
      end

      def line_entries
        @line_entries ||= entries.select { |_, entry| entry.fetch("style") == "line" }.freeze
      end

      def line_keys_by_stem
        @line_keys_by_stem ||= line_entries.to_h do |key, entry|
          [ File.basename(entry.fetch("source"), ".*"), key ]
        end.freeze
      end
  end
end
