import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Item({ to, end, children }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
      {children}
    </NavLink>
  );
}

export default function Header() {
  const { user, profile, openAuth, signOut } = useAuth();

  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          <div className="logo-mark">A</div>
          <span>APEX</span>
        </Link>
        <nav className="nav">
          <Item to="/" end>Inicio</Item>
          <Item to="/explorar">Explorar</Item>
          <Item to="/publicar">Publicar</Item>
          <Item to="/chat">Mensajes</Item>
        </nav>
        <div className="header-actions">
          {user ? (
            <div className="user-menu">
              {profile?.full_name && <span className="user-name">{profile.full_name}</span>}
              <Link to="/cart" className="btn btn-ghost">Carrito</Link>
              <Link to="/pedidos" className="btn btn-ghost">Pedidos</Link>
              <Link to="/profile" className="btn btn-ghost">Perfil</Link>
              {profile?.role === "admin" && <Link to="/admin" className="btn btn-ghost">Admin</Link>}
              <button type="button" className="btn btn-ghost" onClick={signOut}>Salir</button>
            </div>
          ) : (
            <>
              <button type="button" className="btn btn-outline" onClick={() => openAuth("login")}>Iniciar sesión</button>
              <button type="button" className="btn btn-primary" onClick={() => openAuth("signup")}>Registrarse</button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
