import { useEffect, useState, useRef } from "react";
import Product from "./Product";
import Reservation from "./Reservation";
import { createReservation, getActiveReservation, getCurrentCustomer } from "./services/api";

function App() {
  const [customer, setCustomer] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

   const pendingRequest = useRef(null);
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const currentCustomer = await getCurrentCustomer();
        const active = await getActiveReservation().catch(err => err.message === "No active reservation" ? null : Promise.reject(err));
        if (cancelled) return;
        setCustomer(currentCustomer);
        if (active) { setReservation(active.reservation); setProduct(active.product); }
      } catch (err) {
        if (!cancelled && err.message !== "Select a customer first") setError(err.message);
      }
    };
    restoreSession();
    return () => { cancelled = true; };
  }, []);

  const handleBuy = async (selectedProduct) => {
    if (busy.current || !customer || !selectedProduct) return;

    busy.current = true;

    try {
      setLoading(true);
      setError("");

      if (
        !pendingRequest.current ||
        pendingRequest.current.customer_id !== customer.customer_id ||
        pendingRequest.current.product_id !== selectedProduct.product_id
      ) {
        pendingRequest.current = {
          customer_id: customer.customer_id,
          product_id: selectedProduct.product_id,
          key: crypto.randomUUID()
        };
      }

      const data = await createReservation(
        selectedProduct.product_id,
        pendingRequest.current.key
      );

      pendingRequest.current = null;

      if (data.status !== "active") {
        setError(`Reservation is ${data.status}`);
        return;
      }

      setProduct(selectedProduct);
      setReservation(data);

    } catch (err) {
      setError(err.message);

    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const handleBack = () => {
    setReservation(null);
    setProduct(null);
    setError("");
  };

  return (
    <>
      {reservation ? (
        <Reservation
          key={reservation.reservation_id}
          customer={customer}
          reservation={reservation}
          product={product}
          onBack={handleBack}
        />
      ) : (
        <Product
          customer={customer}
          setCustomer={setCustomer}
          onBuy={handleBuy}
          loading={loading}
          apiError={error}
        />
      )}
    </>
  );
}

export default App;
