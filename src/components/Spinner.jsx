export default function Spinner({ label = "Cargando..." }) {
  return (
    <div className="spinner-row">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}
