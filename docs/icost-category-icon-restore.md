# 迁移 iCost 灰白分类图标

[分类映射表](../config/category_icon_mappings/icost-linear.tsv)记录了 15 个一级分类和 79 个子分类。每行包含父分类、账本中的实际名称、图标键和图片的 SHA-256。一级分类另有新建时使用的颜色。同名或相似图形按原图分别匹配，例如 `Job / Subway` 与 `Activities / metro`。保留表中的原始拼写和大小写。

迁移已有账本时，随数据库备份保存**分类图标包**。数据库保存分类 ID 和流水关联，图标包提供图片，本仓库提供映射和校验工具。完整账本的备份与恢复见 [Docker 部署指南](hosting/docker.md#backups-upgrades-and-rollbacks)。

## 1. 在旧机器备份图标包

在原部署的 Compose 目录执行。将生成的压缩包与数据库备份一起保存。包中只有两个图标目录索引和分类图片。

```sh
docker compose exec -T web tar -C /rails -czf /tmp/sure-category-icon-pack.tar.gz config/icost_category_icons.json config/icost_linear_catalog.json public/icost-category-icons
docker compose cp web:/tmp/sure-category-icon-pack.tar.gz ./sure-category-icon-pack.tar.gz
```

## 2. 在新机器装入图片和工具

将图标包复制到新机器，放在源码目录的上一级。在包含本指南的 Sure 源码根目录解包并构建镜像。

```sh
tar -xzf ../sure-category-icon-pack.tar.gz
docker build -t sure-local:icon-restore .
```

在新部署的 Compose 配置中，将 `web` 和 `worker` 的 `image` 都设为 `sure-local:icon-restore`，并设置 `pull_policy: never`。按部署指南恢复数据库、附件和原有配置，启动服务。若复用的镜像已经包含本版本的工具和原图标包，可直接进行校验。

## 3. 选择账本并校验

在新机器的 Compose 目录列出账本。在下面的命令中用目标账本的实际 ID 替换 `FAMILY_UUID`。

```sh
docker compose exec -T web bin/rails runner 'Family.order(:name).pluck(:id, :name).each { |id, name| puts "#{id}  #{name}" }'
docker compose exec -T -e FAMILY_ID=FAMILY_UUID web bin/rails category_icons:restore
```

默认预览会检查 91 份独立图片的 SHA-256，并报告要新建、要替换和已经匹配的分类数。数据库完整恢复后，预期为 `create=0 update=0 matched=94`，此时直接运行下方的 `verify` 即可。

如果预览显示差异，先核对目标账本和映射表。改过名称的分类可能被识别为缺失，同名分类已在其他父级下时工具会报错。确认需要恢复这些分类后执行：

```sh
docker compose exec -T -e FAMILY_ID=FAMILY_UUID -e MODE=apply web bin/rails category_icons:restore
docker compose exec -T -e FAMILY_ID=FAMILY_UUID -e MODE=verify web bin/rails category_icons:restore
```

`apply` 在同一数据库事务内补建缺少的分类、替换已有分类的图标。现有分类保留 ID、名称、颜色和流水关联。清单外的分类继续保留。图片缺失、校验失败或分类层级冲突会中止操作。再次运行 `apply` 应得到零变更。`verify` 在仍有差异时以非零状态退出。

最后打开 **Settings → Categories** 和 **New transaction**，查看同一分类的图标。新建账本可以用这份映射重建分类树；历史流水、用户的自定义排序和其他账本内容需要从原数据库备份恢复。
