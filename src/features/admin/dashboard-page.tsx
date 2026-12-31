import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, ClipboardList, Package } from "lucide-react";
import { formatBdt } from "@/features/catalog/catalog-data";
import { adminOrders, lowStock } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState } from "./admin-ui";

export function DashboardPage() {
  const orders = useQuery({queryKey:["admin","orders"], queryFn:({signal}) => adminOrders(signal)});
  const stock = useQuery({queryKey:["admin","low-stock"], queryFn:({signal}) => lowStock(signal)});
  const revenue = orders.data?.filter(o => o.payment_status === "paid" && o.status !== "cancelled")
    .reduce((sum,o) => sum + Math.round(o.total_bdt * 100), 0);
  return <div className="admin-page">
    <AdminHeading title="Dashboard" description="An overview of orders, revenue and inventory." />
    <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
      <div className="admin-metrics">
        <div><ClipboardList size={20}/><span>Orders</span><strong>{orders.data?.length ?? 0}</strong></div>
        <div><Package size={20}/><span>Paid revenue</span><strong>{formatBdt((revenue ?? 0) / 100)}</strong></div>
      </div>
    </AdminState>
    <AdminState loading={stock.isPending} error={stock.error} retry={() => void stock.refetch()}>
      <div className="admin-metric-stock"><Boxes size={19}/><span>Low-stock variants</span><strong>{stock.data?.length ?? 0}</strong></div>
      <section className="admin-section"><h2>Low stock</h2><p>Active products with 5 or fewer units.</p>
        {!stock.data?.length ? <AdminEmpty>No low-stock variants.</AdminEmpty> :
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Variant</th><th>Stock</th><th></th></tr></thead>
            <tbody>{stock.data.map(v => <tr key={v.id}><td>{v.products.name}</td><td>{v.size} / {v.color}</td><td>{v.stock}</td>
              <td><Link to={`/fitora/admin/products/${v.product_id}/edit`}>Edit <ArrowRight size={14}/></Link></td></tr>)}</tbody></table></div>}
      </section>
    </AdminState>
    <section className="admin-section"><h2>Recent orders</h2>
      <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
        {!orders.data?.length ? <AdminEmpty>No orders yet.</AdminEmpty> : <div className="admin-order-list">
          {orders.data.slice(0,5).map(o => <Link key={o.id} to={`/fitora/admin/orders/${o.id}`}>
            <span>#{o.id.slice(0,8)} · {o.status}</span><strong>{formatBdt(o.total_bdt)}</strong><ArrowRight size={16}/>
          </Link>)}
        </div>}
      </AdminState>
    </section>
  </div>;
}

