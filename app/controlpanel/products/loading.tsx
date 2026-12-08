import { CatalogLoadingSkeleton } from "@/app/warehouse/inventory/InventoryLoading";
import WarehousePageLoading from "@/components/warehouse/WarehousePageLoading";

export default function ControlPanelProductsLoading() {
  return (
    <WarehousePageLoading
      titleEn="Products"
      titleTh="สินค้า"
      routePath="/controlpanel/products"
    >
      <CatalogLoadingSkeleton showTitle={false} />
    </WarehousePageLoading>
  );
}
