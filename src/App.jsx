import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Admin from "./pages/Admin";
import Carousel from "./pages/Carousel";
import Cart from "./pages/Cart";
import Chat from "./pages/Chat";
import Checkout from "./pages/Checkout";
import EditProduct from "./pages/EditProduct";
import Explore from "./pages/Explore";
import Home from "./pages/Home";
import Orders from "./pages/Orders";
import Privacy from "./pages/Privacy";
import Product from "./pages/Product";
import Profile from "./pages/Profile";
import Publish from "./pages/Publish";
import Reels from "./pages/Reels";
import Terms from "./pages/Terms";

function ExploreRedirect() {
  const location = useLocation();
  return <Navigate to={`/explorar${location.search}`} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/explorar" element={<Explore />} />
        <Route path="/explore" element={<ExploreRedirect />} />
        <Route path="/p/:slug" element={<Product />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/publicar" element={<ProtectedRoute><Publish /></ProtectedRoute>} />
        <Route path="/editar/:id" element={<ProtectedRoute><EditProduct /></ProtectedRoute>} />
        <Route path="/publish" element={<Navigate to="/publicar" replace />} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
        <Route path="/reels" element={<Reels />} />
        <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
        <Route path="/pedidos" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
        <Route path="/orders" element={<Navigate to="/pedidos" replace />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/carousel" element={<Carousel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
