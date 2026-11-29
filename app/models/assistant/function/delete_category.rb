class Assistant::Function::DeleteCategory < Assistant::Function
  class << self
    def name
      "delete_category"
    end

    def description
      <<~INSTRUCTIONS
        Deletes a category from the user's family. This cannot be undone.

        Use get_categories first to find the category id. A category can be deleted only
        when it and its subcategories have no transactions. Empty subcategories are kept
        as top-level categories. Budget allocations for the deleted category are removed.

        Confirm with the user before calling this tool.
      INSTRUCTIONS
    end
  end

  def strict_mode?
    false
  end

  def params_schema
    build_schema(
      required: [ "id" ],
      properties: {
        id: {
          type: "string",
          description: "ID of the category to delete (use get_categories to find it)"
        },
        replacement_id: {
          type: "string",
          description: "Legacy optional replacement category ID. A category with transactions cannot be deleted."
        }
      }
    )
  end

  def call(params = {})
    category = find_category(params["id"])
    return error("not_found", "Category with id '#{params["id"]}' not found.") unless category

    replacement = nil
    unless params["replacement_id"].nil?
      replacement = find_category(params["replacement_id"])
      return error("replacement_not_found", "Replacement category with id '#{params["replacement_id"]}' not found.") unless replacement
      return error("invalid_replacement", "A category cannot replace itself.") if replacement == category
    end

    name = category.name_with_parent
    Category.destroy_unused!(family: family, category: category)

    message = "Category '#{name}' deleted."
    { success: true, id: category.id, replacement_id: replacement&.id, message: message }
  rescue Category::InUseError
    error("category_in_use", I18n.t("categories.deletion_guard.in_use"))
  end

  private
    def find_category(id)
      family.categories.find_by(id: id) if valid_uuid?(id)
    end

    def error(key, message)
      { success: false, error: key, message: message }
    end
end
