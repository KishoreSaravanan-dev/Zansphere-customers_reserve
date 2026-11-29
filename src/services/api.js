const API_URL = import.meta.env.VITE_API_URL || "/api";

const request = async (endpoint, method = "GET", body) => {

    const response = await fetch(`${API_URL}${endpoint}`, {
        method,
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Request failed");
    }

    return data;
};

export const getCustomers = () =>
    request("/customers");

export const getCurrentCustomer = () => request("/customers/me");

export const selectCustomer = (customer_id) =>
    request("/customers/select", "POST", { customer_id });

export const getProducts = () =>
    request("/products");

export const createReservation = (product_id, idempotency_key) =>
    request("/reservations", "POST", {
        product_id,
        idempotency_key
    });

export const getReservation = (id) =>
    request(`/reservations/${id}`);

export const getActiveReservation = () => request("/reservations/active");

export const confirmReservation = (id) =>
    request(`/reservations/${id}/confirm`, "POST");

export const cancelReservation = (id) =>
    request(`/reservations/${id}/cancel`, "POST");
