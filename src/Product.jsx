import logo from "./assets/zanSphere.png";
import "./index.css";
import product_image from "./assets/AirPods.png"
import product_image1 from "./assets/Airpods1.png"
import { useState, useEffect } from "react";
import { getCustomers, selectCustomer, getProducts } from "./services/api";

const productPath = [
  "Home",
  "Audio & Video",
  "Headset",
  "Earphones",
  "Wireless Earphones",
  "True Wireless",
  "APPLE True Wireless",
  "AirPods 4 Wireless Earbuds",
];

function Product({
  customer,
  setCustomer,
  onBuy,
  loading,
  apiError
}) {
  const [customers, setCustomers] = useState([]);
  const [product, setProduct] = useState(null);
  const [error, setError] = useState("");
  const [selecting, setSelecting] = useState(false);

  useEffect(() => {
    getCustomers()
      .then(data => setCustomers(data))
      .catch(err => setError(err.message));
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer;

    const fetchProduct = async () => {
      try {
        const data = await getProducts();

        if (!stopped) {
          setProduct(data[0] || null);
        }

      } catch (err) {
        if (!stopped) {
          setProduct(null);
          setError(err.message);
        }
      } finally {
        if (!stopped) {
          timer = setTimeout(fetchProduct, 1000);
        }
      }
    };

    fetchProduct();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  const handleCustomer = async (customer_id) => {
    try {
      setSelecting(true);
      setError("");

      const data = await selectCustomer(customer_id);

      setCustomer(data.customer);

    } catch (err) {
      setCustomer(null);
      setError(err.message);

    } finally {
      setSelecting(false);
    }
  };

  const price = product
    ? Number(product.price).toLocaleString("en-IN")
    : "—";

  const originalPrice = product
    ? (Number(product.price) + 5000).toLocaleString("en-IN")
    : "—";

  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Zansphere home">
          <img src={logo} alt="" />
          <strong>Customer_Reserve</strong>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#holds">Products</a>
          <a href="#inventory">Cart</a>
        </nav>

        <div className="customer-picker">
          <label htmlFor="customer-select" className="customer-label">
            DEMO CUSTOMER:
          </label>

          <span className="customer-initial">
            {customer?.customer_name?.[0] || "?"}
          </span>

          <select
            id="customer-select"
            value={customer?.customer_id ?? ""}
            disabled={loading || selecting}
            onChange={(event) => {
              const id = Number(event.target.value);
              if (id) handleCustomer(id);
            }}
            aria-label="Choose demo customer"
          >
            <option value="" disabled>
              Select Customer
            </option>

            {customers.map((c) => (
              <option
                key={c.customer_id}
                value={c.customer_id}
              >
                {c.customer_name}
              </option>
            ))}
          </select>
        </div>

        <button className="profile-button" aria-label="Profile">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="3" />
            <path d="M6.5 19a5.5 5.5 0 0 1 11 0" />
          </svg>
        </button>
      </header>

      {(error || apiError) && (
        <p className="api-error">
          {error || apiError}
        </p>
      )}

      <div className="product-breadcrumb">
        <nav aria-label="Breadcrumb">
          <ol>
            {productPath.map((item, index) => (
              <li key={item}>
                <span
                  className={
                    index === productPath.length - 1
                      ? "breadcrumb-current"
                      : "breadcrumb-link"
                  }
                >
                  {item}
                </span>

                {index !== productPath.length - 1 && (
                  <span className="breadcrumb-separator">/</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="product-details-section">
        <div className="product_image">
          <div className="stock-badge">
            <p>Limited Stock</p>
          </div>
          <img src={product_image} alt="AirPods" className="product-main-img" width="200" height="200" />
          <img src={product_image1} alt="" className="product-main-img" width="200" height="200" />
          <h3 className="edition-tag">Premium Edition</h3>
        </div>

        <div className="side_panel">
          <h2 className="product-title">{product?.product_name || "Loading product..."}</h2>
          <p className="product-description">
            Apple AirPods 4 Wireless Earbuds, Personalised Spatial Audio, Sweat and Water Resistant Bluetooth Headset (White, True Wireless)
          </p>

          <div className="price-container">
            <div className="price-row">
              <span className="price-current">₹{price}</span>
              <del className="price-original">₹{originalPrice}</del>
              <span className="price-badge">Flash Deal</span>
            </div>
            <p className="price-demo-note">Demo pricing • No transaction needed</p>
          </div>

          <div className="variant-group">
            <span className="variant-label">Edition</span>
            <div className="edition-options">
              <label className="edition-pill">
                <span>Premium Edition</span>
              </label>
            </div>
          </div>

          <div className="variant-group color-row">
            <span className="variant-label">Color:</span>
            <span className="color-tag">White</span>
          </div>

          <div className="highlights-group">
            <h3 className="section-heading">Key Highlights</h3>
            <ul className="highlights-list">
              <li>Active noise cancellation</li>
              <li>Up to 6 hours battery</li>
              <li>Lightweight over-ear build</li>
              <li>Lossless Bluetooth 5.3</li>
            </ul>
          </div>

          <div className="live-status-card">
            <div className="stock-status-row">
              <span className="status-indicator-dot"></span>
              <span className="stock-label">Live stock status:</span>
              <span className="stock-count-highlight">{!product
                ? "Stock unavailable"
                : product.available_stock > 0
                  ? `${product.available_stock} unit(s) available`
                  : "Out of stock"}
              </span>
            </div>
            <p className="queue-info-text">
              Live queue active. When you click reserve, a 2-minute server hold guarantees this unit for customer <strong>{customer?.customer_name || "Not selected"}</strong>.
            </p>
          </div>

          <div className="action-group">
            <button type="button" className="buy-btn" disabled={
              loading ||
              selecting ||
              !customer?.customer_id ||
              !product ||
              product.available_stock <= 0
            }
              onClick={() => onBuy(product)}
            >
              {loading
                ? "Reserving..."
                : product?.available_stock === 0
                  ? "Out of Stock"
                  : "Buy / Reserve Unit"}
            </button>
            <p className="reserve-note">Reserve one unit now. Confirm or cancel within 2 minutes.</p>
          </div>
        </div>
      </div>

      <footer className="page-footer">
        <ul>
          <li>Zansphere Reservation System Demo</li>
          <li>2-minute server-guaranteed stock hold</li>
          <li>Fictional assessment product</li>
        </ul>
      </footer>
    </>
  );
}

export default Product;