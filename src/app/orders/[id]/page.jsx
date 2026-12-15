
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";

export default function OrderDetailsPage() {
  const params = useParams();
  const orderId = params?.id;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!orderId) return;

    async function loadOrder() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 401) {
            window.location.href =
              `/login?redirect=/orders/${orderId}`;
            return;
          }

          throw new Error(
            data?.message || "Failed to load order."
          );
        }

        setOrder(data?.order || null);
      } catch (err) {
        console.error("Order details error:", err);
        setError(
          err?.message || "Unable to load this order."
        );
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [orderId]);

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  function formatMoney(value) {
    return Number(value || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatStatus(status) {
    if (!status) return "Pending";

    return (
      String(status).charAt(0).toUpperCase() +
      String(status).slice(1)
    );
  }

  function getStatusClasses(status) {
    switch (String(status || "").toLowerCase()) {
      case "delivered":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "shipped":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "processing":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "confirmed":
        return "bg-cyan-50 text-cyan-700 border-cyan-200";
      case "cancelled":
        return "bg-red-50 text-red-700 border-red-200";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200";
    }
  }

  function getStatusIcon(status) {
    switch (String(status || "").toLowerCase()) {
      case "delivered":
        return CheckCircle2;
      case "shipped":
        return Truck;
      case "processing":
        return Clock3;
      case "cancelled":
        return XCircle;
      default:
        return Package;
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="container-main flex min-h-[70vh] items-center justify-center px-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <Package
              size={35}
              className="mx-auto animate-pulse text-blue-600"
            />
            <h1 className="mt-5 text-xl font-black text-slate-950">
              Loading order details
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Please wait while we retrieve your order.
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="container-main flex min-h-[70vh] items-center justify-center px-4 py-12">
          <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <Package
              size={42}
              className="mx-auto text-red-500"
            />
            <h1 className="mt-5 text-2xl font-black text-slate-950">
              Order Not Found
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              {error || "We could not find this order."}
            </p>
            <Link
              href="/orders"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white hover:bg-blue-700"
            >
              <ArrowLeft size={17} />
              Back to Orders
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const customer = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];

  const customerName =
    [customer.firstName, customer.lastName]
      .filter(Boolean)
      .join(" ") || "—";

  const subtotal = Number(order.subtotal || 0);
  const deliveryFee = Number(order.deliveryFee || 0);
  const total = Number(order.total || subtotal + deliveryFee);

  const currentStatus = String(
    order.orderStatus || "pending"
  ).toLowerCase();

  const statusOrder = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
  ];

  const currentIndex = statusOrder.indexOf(currentStatus);
  const StatusIcon = getStatusIcon(currentStatus);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="container-main px-4 py-8 sm:px-6 sm:py-10 lg:px-8">

        <div className="mb-7 flex flex-wrap items-center gap-2 text-sm">
          <Link href="/" className="text-slate-500 hover:text-blue-600">
            Home
          </Link>
          <span className="text-slate-300">/</span>
          <Link
            href="/orders"
            className="text-slate-500 hover:text-blue-600"
          >
            My Orders
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-900">
            {order.orderNumber || "Order"}
          </span>
        </div>

        <section className="overflow-hidden rounded-3xl bg-slate-950 text-white shadow-sm">
          <div className="p-6 sm:p-9">
            <Link
              href="/orders"
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft size={16} />
              Back to My Orders
            </Link>

            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-blue-400">
                  Order Details
                </p>
                <h1 className="mt-2 text-3xl font-black sm:text-4xl">
                  {order.orderNumber || "Order"}
                </h1>
                <div className="mt-4 flex flex-wrap gap-5 text-sm text-slate-400">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays size={15} />
                    {formatDate(order.createdAt)}
                  </span>
                  <span>
                    {items.length}{" "}
                    {items.length === 1 ? "product" : "products"}
                  </span>
                </div>
              </div>

              <span
                className={`inline-flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${getStatusClasses(
                  currentStatus
                )}`}
              >
                <StatusIcon size={16} />
                {formatStatus(currentStatus)}
              </span>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Truck size={21} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Delivery Progress
              </p>
              <h2 className="text-lg font-black text-slate-950">
                {formatStatus(currentStatus)}
              </h2>
            </div>
          </div>

          {currentStatus === "cancelled" ? (
            <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
              <XCircle size={18} className="mr-2 inline" />
              This order has been cancelled.
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-5">
              {statusOrder.map((status, index) => {
                const completed =
                  currentIndex >= 0 && index <= currentIndex;

                return (
                  <div key={status} className="text-center">
                    <div
                      className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full ${
                        completed
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 size={20} />
                      ) : (
                        <Package size={19} />
                      )}
                    </div>
                    <p
                      className={`mt-2 text-xs font-bold ${
                        completed ? "text-blue-700" : "text-slate-400"
                      }`}
                    >
                      {formatStatus(status)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <ShoppingBag size={19} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Your Purchase
                </p>
                <h2 className="text-lg font-black text-slate-950">
                  Order Items
                </h2>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="py-8 text-sm text-slate-500">
                No product details are available for this order.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item, index) => {
                  const quantity = Number(item.quantity || 1);
                  const price = Number(item.price || 0);
                  const image =
                    item.image ||
                    item.images?.[0] ||
                    "";

                  const itemTotal = Number(
                    item.subtotal || price * quantity
                  );

                  return (
                    <div
                      key={item.productId || index}
                      className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"
                    >
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                        {image ? (
                          <img
                            src={image}
                            alt={item.name || "Product"}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package
                            size={30}
                            className="text-slate-300"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="font-black text-slate-950">
                          {item.name || "Product"}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Quantity: {quantity}
                        </p>
                        <p className="mt-2 text-sm text-slate-500">
                          Unit Price:{" "}
                          <span className="font-semibold text-slate-700">
                            ${formatMoney(price)}
                          </span>
                        </p>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Total
                        </p>
                        <p className="mt-1 font-black text-slate-950">
                          ${formatMoney(itemTotal)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="space-y-6">

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <MapPin size={19} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    Delivery
                  </p>
                  <h2 className="text-lg font-black text-slate-950">
                    Delivery Information
                  </h2>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <InfoRow label="Customer" value={customerName} />
                <InfoRow label="Email" value={customer.email || "—"} />
                <InfoRow label="Phone" value={customer.phone || "—"} />

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Address
                  </p>
                  <p className="mt-1 text-sm leading-6 text-slate-700">
                    {customer.address || "—"}
                    {customer.city ? `, ${customer.city}` : ""}
                    {customer.state ? `, ${customer.state}` : ""}
                    {customer.postalCode
                      ? `, ${customer.postalCode}`
                      : ""}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck size={19} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Payment
                  </p>
                  <h2 className="text-lg font-black text-slate-950">
                    Payment Details
                  </h2>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <InfoRow
                  label="Method"
                  value={
                    order.paymentMethod === "cod"
                      ? "Cash on Delivery"
                      : order.paymentMethod || "—"
                  }
                />

                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-500">
                    Status
                  </span>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold capitalize text-amber-700">
                    {formatStatus(order.paymentStatus || "pending")}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Payment Summary
              </p>
              <h2 className="mt-1 text-lg font-black text-slate-950">
                Order Total
              </h2>

              <div className="mt-5 space-y-3 border-b border-slate-100 pb-5">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-semibold text-slate-900">
                    ${formatMoney(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Delivery</span>
                  <span className="font-semibold text-slate-900">
                    {deliveryFee === 0
                      ? "FREE"
                      : `$${formatMoney(deliveryFee)}`}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-4">
                <span className="text-lg font-black text-slate-950">
                  Total
                </span>
                <span className="text-2xl font-black text-blue-600">
                  ${formatMoney(total)}
                </span>
              </div>
            </section>
          </aside>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <Link
            href="/orders"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 hover:border-blue-200 hover:text-blue-600"
          >
            <ArrowLeft size={17} />
            Back to My Orders
          </Link>

          <Link
            href="/products"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            <ShoppingBag size={17} />
            Continue Shopping
          </Link>
        </div>
      </div>
    </main>
  );
}

function InfoRow({ label, value }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-semibold text-slate-700">
        {value}
      </p>
    </div>
  );
}
