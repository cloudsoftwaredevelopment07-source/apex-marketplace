import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="links">
        <Link to="/terms">Terms of Use</Link>
        <Link to="/privacy">Privacy Policy</Link>
      </div>
      <div>© 2026 APEX Marketplace. Compra y vende con confianza.</div>
    </footer>
  );
}
