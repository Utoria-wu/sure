class Category::DeletionsController < ApplicationController
  before_action :require_non_guest!
  before_action :set_category

  def new
    @in_use = @category.used_by_transactions?
  end

  def create
    Category.destroy_unused!(family: Current.family, category: @category)
    redirect_back_or_to transactions_path, notice: t(".success")
  rescue Category::InUseError
    redirect_back_or_to categories_path, alert: t("categories.deletion_guard.in_use")
  end

  private
    def set_category
      @category = Current.family.categories.find(params[:category_id])
    end
end
