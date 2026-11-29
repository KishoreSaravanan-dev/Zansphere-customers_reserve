import { useState, useEffect } from "react";
import { CheckCircle } from "lucide-react";
import product_image from "./assets/AirPods.png";
import { getReservation, confirmReservation, cancelReservation } from "./services/api";

import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Customer {
  customer_id: number;
  customer_name: string;
}

interface ReservationData {
  reservation_id: string;
  customer_id: number;
  product_id: number;
  status: "active" | "confirmed" | "cancelled" | "expired";
  created_at: string;
  expires_at: string;
  idempotency_key: string;
}

interface ProductData {
  product_id: number;
  product_name: string;
  price: number | string;
  available_stock: number;
}

interface ReservationProps {
  customer: Customer;
  reservation: ReservationData;
  product: ProductData;
  onBack?: () => void;
}

function Reservation({
  customer,
  reservation,
  product,
  onBack
}: ReservationProps) {

  const [time, setTime] = useState(() =>
    Math.max(
      0,
      Math.ceil(
        (new Date(reservation.expires_at).getTime()
          - Date.now()) / 1000
      )
    )
  );
  const [status, setStatus] = useState(reservation.status);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const id = reservation.reservation_id;
  const price = Number(product.price).toLocaleString("en-IN");

  useEffect(() => {

    if (status !== "active") return;

    const expiry = new Date(reservation.expires_at).getTime();

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((expiry - Date.now()) / 1000)
      );

      setTime(remaining);
    };

    updateTimer();

    const timer = setInterval(updateTimer, 1000);

    return () => clearInterval(timer);

  }, [reservation.expires_at, status]);


  useEffect(() => {
    if (status !== "active" || loading) return;

    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const checkStatus = async () => {
      try {
        const data = await getReservation(id);

        if (!stopped) {
          setStatus(data.status);
        }

      } catch (err) {
        if (!stopped) {
          setError((err as Error).message);
        }

      } finally {
        if (!stopped) {
          timer = setTimeout(checkStatus, 1000);
        }
      }
    };

    checkStatus();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };

  }, [id, status, loading]);


  useEffect(() => {

    if (status === "expired") {
      onBack?.();
    }

  }, [status, onBack]);


  const handleConfirm = async () => {

    if (loading || status !== "active" || time === 0) return;

    try {
      setLoading(true);
      setError("");

      const data = await confirmReservation(id);

      setStatus(data.status);
      setDialogOpen(true);

    } catch (err) {
      setError((err as Error).message);

    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {

    if (loading || status !== "active") return;

    try {
      setLoading(true);
      setError("");

      const data = await cancelReservation(id);

      setStatus(data.status);
      onBack?.();

    } catch (err) {
      setError((err as Error).message);

    } finally {
      setLoading(false);
    }
  };

  const handleBackClick = async () => {
    if (loading) return;

    if (status === "active") {
      await handleCancel();
      return;
    }

    onBack?.();
  };

  return (
    <div className="reservation-page">
      <div className="reservation-container">
        <div className="Reservation">
          <div className="aside_header">
            <h2>Payment page</h2>
            <p className="demo-badge">Demo</p>
          </div>

          <button
            type="button"
            className="back"
            disabled={loading}
            onClick={handleBackClick}
          >
            <span className="back-arrow" aria-hidden="true">←</span>
            <h5>Back to product</h5>
          </button>

          <div className="product_timer">
            <span className="active-res-badge">
              {status === "confirmed"
                ? "Reservation Confirmed"
                : status === "cancelled"
                  ? "Reservation Cancelled"
                  : status === "expired"
                    ? "Reservation Expired"
                    : "Active reservation"}
            </span>
            <h2>
              {status === "confirmed"
                ? "Your product is confirmed!"
                : status === "cancelled"
                ? "Hold has been released"
                : status === "expired"
                ? "Your reservation has expired"
                : "Your product is on hold"}
            </h2>
            <p className="timer-subtitle">
              Confirm before the timer ends to keep the product
            </p>

            <div className="timer">
              <h1 className={status === "expired" ? "expired" : ""}>
                {String(Math.floor(time / 60)).padStart(2, "0")}:{String(time % 60).padStart(2, "0")}
              </h1>

              {status === "expired" && (
                <p className="expired-text">
                  Reservation Expired!
                </p>
              )}

              <p className="stock-reserved-note">
                {status === "confirmed"
                  ? "Stock permanently allocated"
                  : status === "active"
                  ? "Stock reserved exclusively"
                  : "Stock released"}
              </p>
            </div>

            <div className="reservation-actions">
              <button
                type="button"
                className="btn-confirm-res"
                disabled={
                  loading ||
                  time === 0 ||
                  status !== "active"
                }
                onClick={handleConfirm}
              >
                {loading
                  ? "Processing..."
                  : status === "confirmed"
                    ? "Confirmed ✓"
                    : "Confirm Reservation"}
              </button>
              <button
                type="button"
                className="btn-cancel-res"
                disabled={loading || status !== "active"}
                onClick={handleCancel}
              >
                Cancel Reservation
              </button>

              {error && (
                <p style={{ color: "red", textAlign: "center" }}>
                  {error}
                </p>
              )}

            </div>

            <p className="cancel-hint">
              Cancelling or letting the hold expire makes this unit available again.
            </p>
          </div>
        </div>

        <aside className="order_summary">
          <p className="summary-kicker">ORDER SUMMARY</p>

          <div className="summary-product-card">
            <img src={product_image} alt="Airpods 4" className="summary-product-img" />
            <div className="summary-product-info">
              <span className="drop-badge">LIMITED DROP</span>
              <h2>Airpods 4</h2>
              <div className="summary-meta">
                <span>Color: <strong>White</strong></span>
                <span>QTY: 1-unit</span>
              </div>
              <h3 className="summary-price">₹{price}</h3>
            </div>
          </div>

          <div className="summary-breakdown">
            <div className="summary-row">
              <span className="summary-key">Reservation Reference</span>
              <span className="summary-val mono">{reservation.reservation_id}</span>
            </div>
            <div className="summary-row">
              <span className="summary-key">Reserved By</span>
              <span className="summary-val">{customer.customer_name}</span>
            </div>
            <div className="summary-row">
              <span className="summary-key">Hold Created At</span>
              <span className="summary-val">
                {new Date(reservation.created_at).toLocaleTimeString()}
              </span>
            </div>
            <div className="summary-row">
              <span className="summary-key">Stock Allocation</span>
              <span className="summary-val status-locked">{status === "confirmed"
                ? "Permanently Allocated"
                : status === "active"
                  ? "Warehouse Locked"
                  : "Stock Released"}
              </span>
            </div>
            <div className="summary-divider" />
            <div className="summary-row">
              <span className="summary-key">Item Subtotal</span>
              <span className="summary-val">₹{price}</span>
            </div>
            <div className="summary-row">
              <span className="summary-key">Flash Hold Deposit</span>
              <span className="summary-val">₹0 (Free Hold)</span>
            </div>
            <div className="summary-divider" />
            <div className="summary-row total-row">
              <span className="summary-key">Total Value</span>
              <span className="summary-val">₹{price}</span>
            </div>
          </div>
        </aside>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogBody className="py-8 text-center">
            <CheckCircle className="mx-auto mb-4 h-16 w-16 text-green-600" />
            <DialogTitle className="mb-2 text-xl font-semibold">
              Reservation Confirmed!
            </DialogTitle>
            <DialogDescription className="mb-6 text-base">
              Your unit has been reserved successfully. Stock is now locked for{" "}
              <span className="font-medium text-foreground">{customer.customer_name}</span>.
            </DialogDescription>
            <div className="bg-muted/30 mb-6 rounded-lg p-4">
              <div className="mb-2 flex justify-between text-sm">
                <span>Product:</span>
                <span className="font-medium">Airpods 4 (White)</span>
              </div>
              <div className="mb-2 flex justify-between text-sm">
                <span>Reference:</span>
                <span className="font-medium">{reservation.reservation_id}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Amount:</span>
                <span className="font-medium">₹{price}</span>
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button className="w-full">Continue</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default Reservation;
