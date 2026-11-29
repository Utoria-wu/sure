# Local icon packs

Sure supports two optional icon packs. The app uses its bundled category icons and account logo options whenever the local packs are absent.

| Pack | Paths relative to the repository root |
| --- | --- |
| Category icons | `config/icost_category_icons.json`, `config/icost_linear_catalog.json`, `public/icost-category-icons/` |
| Account and bank icons | `public/icost-account-icons/` including `catalog-v2.json`, `avatar-urls.json` and their WebP files |

Copy any existing packs into those paths before building the Docker image. Preserve the file names and catalog IDs so saved category and account choices resolve as before. For an existing Docker installation, copy the relevant paths from its application container into the checkout. For example, replace `sure-web` with your web container name and run these commands from the repo root.

```sh
docker cp sure-web:/rails/config/icost_category_icons.json config/
docker cp sure-web:/rails/config/icost_linear_catalog.json config/
docker cp sure-web:/rails/public/icost-category-icons public/
docker cp sure-web:/rails/public/icost-account-icons public/
```

Use asset packs you have permission to use. Keep the assets and catalogs local. They are excluded from Git.

For the 94-category iCost Linear mapping, see the [Chinese migration and verification guide](icost-category-icon-restore.md).
