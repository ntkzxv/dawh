-- Performance indexes for FK joins, list ordering and filters. Rollback: DROP INDEX app.<name> for each index below.
CREATE INDEX IF NOT EXISTS goods_receipt_lines_po_line_idx ON app.goods_receipt_lines(purchase_order_line_id);
CREATE INDEX IF NOT EXISTS supplier_receipt_lines_po_line_idx ON app.supplier_receipt_lines(purchase_order_line_id);
CREATE INDEX IF NOT EXISTS stock_movements_occurred_id_idx ON app.stock_movements(occurred_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS stock_balances_product_idx ON app.stock_balances(product_id);
CREATE INDEX IF NOT EXISTS sale_installments_unpaid_due_idx ON app.sale_installments(due_on, id) WHERE paid_amount < amount;
CREATE INDEX IF NOT EXISTS inventory_documents_kind_posted_idx ON app.inventory_documents(kind, posted_at DESC);
CREATE INDEX IF NOT EXISTS inventory_documents_transfer_pair_idx ON app.inventory_documents(transfer_pair_id);
CREATE INDEX IF NOT EXISTS sales_open_type_idx ON app.sales(sale_type) WHERE cancelled_at IS NULL AND closed_at IS NULL;
CREATE INDEX IF NOT EXISTS goods_receipts_branch_id_idx ON app.goods_receipts(receiving_branch_id, id DESC);
CREATE INDEX IF NOT EXISTS purchase_orders_supplier_idx ON app.purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS products_category_idx ON app.products(category_id);
CREATE INDEX IF NOT EXISTS products_unit_idx ON app.products(unit_id);
CREATE INDEX IF NOT EXISTS products_brand_idx ON app.products(brand_id);
CREATE INDEX IF NOT EXISTS products_group_idx ON app.products(group_id);
CREATE INDEX IF NOT EXISTS products_model_idx ON app.products(model_id);
CREATE INDEX IF NOT EXISTS issue_reports_status_idx ON app.issue_reports(status);
CREATE INDEX IF NOT EXISTS audit_events_created_id_idx ON app.audit_events(created_at DESC, id DESC);
