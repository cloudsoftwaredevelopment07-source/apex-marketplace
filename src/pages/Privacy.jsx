import { useEffect } from "react";
import Layout from "../components/Layout";

export default function Privacy() {
  useEffect(() => {
    document.title = "Privacy Policy • APEX";
  }, []);

  return (
    <Layout>
      <main className="legal">
        <h1>Privacy Policy</h1>
        <p>Última actualización: Diciembre 2026</p>
        <h2>1. Información que recopilamos</h2>
        <p>Recopilamos tu correo electrónico, nombre, información de perfil y datos de transacciones para operar la plataforma.</p>
        <h2>2. Uso de la información</h2>
        <p>Usamos tus datos para autenticación, procesamiento de pedidos, comunicación entre compradores y vendedores, y mejora del servicio.</p>
        <h2>3. Compartir información</h2>
        <p>No vendemos tu información personal. Solo la compartimos cuando es necesario para completar una transacción o por requerimiento legal.</p>
        <h2>4. Seguridad</h2>
        <p>Utilizamos Supabase para almacenar datos de forma segura con cifrado y controles de acceso.</p>
        <h2>5. Tus derechos</h2>
        <p>Puedes solicitar acceso, corrección o eliminación de tus datos contactándonos.</p>
      </main>
    </Layout>
  );
}
