require "csv"
require "digest"

class Category::IconMapping
  MANIFEST = Rails.root.join("config/category_icon_mappings/icost-linear.tsv")

  def initialize(family)
    @family = family
    @rows = CSV.read(MANIFEST, headers: true, col_sep: "\t", encoding: "UTF-8")
  end

  def reconcile(apply: false)
    check_assets!
    @family.with_lock do
      categories = @family.categories.lock.index_by(&:name)
      counts = { create: 0, update: 0, matched: 0 }
      @rows.each do |row|
        name, parent_name, icon = row.values_at("name", "parent", "icon")
        parent = parent_name && categories.fetch(parent_name)
        category = categories[name]
        if category
          if category.parent_id != parent&.id || parent&.new_record?
            raise "Category #{name.inspect} already exists under a different parent"
          end
          if category.lucide_icon == icon
            counts[:matched] += 1
          else
            # An icon restore must also preserve legacy child colors.
            category.update_columns(lucide_icon: icon, updated_at: Time.current) if apply
            counts[:update] += 1
          end
        else
          category = @family.categories.build(name: name, parent: parent, color: parent&.color || row.fetch("root_color"), lucide_icon: icon)
          category.save! if apply
          categories[name] = category
          counts[:create] += 1
        end
      end
      counts
    end
  end

  private
    def check_assets!
      catalog = Category::IcostIconCatalog
      @rows.map { |row| row.values_at("icon", "sha256") }.uniq.each do |icon, checksum|
        asset = catalog.asset(icon)
        unless asset && catalog.line?(icon) && catalog.display_key(icon) == icon
          raise "Missing gray line icon #{icon} in the local category catalog"
        end
        path = Rails.public_path.join(asset.delete_prefix("/"))
        unless path.file? && Digest::SHA256.file(path).hexdigest == checksum
          raise "Missing or changed category artwork: #{asset}"
        end
      end
    end
end
