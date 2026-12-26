const CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";

type CheckoutOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: () => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => { open: () => void };
  }
}

/** Loads Razorpay's script once, and only when someone wants to pay. Returns false if it could not be loaded. */
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_URL;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.head.append(script);
  });
}

/** "done" only means that the window reported success. The server still has to ask Razorpay. */
export async function openCheckout(options: Omit<CheckoutOptions, "handler" | "modal">) {
  const isLoaded = await loadCheckout();
  const { Razorpay } = window;
  if (!isLoaded || !Razorpay) return "failed";
  return new Promise<"done" | "closed" | "failed">((resolve) => {
    try {
      const checkout = new Razorpay({
        ...options,
        handler: () => resolve("done"),
        modal: { ondismiss: () => resolve("closed") },
      });
      checkout.open();
    } catch (error) {
      console.error("payment window failed", error);
      resolve("failed");
    }
  });
}
