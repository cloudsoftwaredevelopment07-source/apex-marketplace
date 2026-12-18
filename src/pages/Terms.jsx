import { useEffect } from "react";
import Layout from "../components/Layout";

export default function Terms() {
  useEffect(() => {
    document.title = "Terms of Use • APEX";
  }, []);

  return (
    <Layout>
      <main className="legal">
        <h1>Terms of Use</h1>
        <p>Última actualización: Diciembre 2026</p>
        <h2>1. Aceptación de los términos</h2>
        <p>Al usar APEX Marketplace aceptas estos términos. Si no estás de acuerdo, no uses la plataforma.</p>
        <h2>2. Cuentas</h2>
        <p>Eres responsable de mantener la seguridad de tu cuenta y de toda la actividad que ocurra bajo ella.</p>
        <h2>3. Comisiones</h2>
        <p>APEX cobra el 15% de comisión sobre cada venta completada. El pago se retiene hasta que el comprador confirme la entrega.</p>
        <h2>4. Productos y contenido</h2>
        <p>Los vendedores son responsables del contenido que publican. APEX se reserva el derecho de eliminar productos que violen estas normas.</p>
        <h2>5. Limitación de responsabilidad</h2>
        <p>APEX actúa como intermediario. No se hace responsable de la calidad de los productos ni de disputas entre usuarios más allá del sistema de escrow.</p>
      </main>
    </Layout>
  );
}
