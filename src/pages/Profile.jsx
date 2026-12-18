import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { saveProfile, uploadProductFile } from "../lib/api";

export default function Profile() {
  const { user, profile, profileLoading, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [preview, setPreview] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  useEffect(() => {
    document.title = "Mi Perfil • APEX";
  }, []);

  useEffect(() => {
    if (!user || profileLoading) return;
    const name = profile?.full_name || "";
    setFullName(name);
    setBio(profile?.bio || "");
    const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "U")}&background=00A86B&color=fff`;
    setPreview(profile?.avatar_url || fallback);
    setAvatarUrl(profile?.avatar_url || null);
    setReady(true);
  }, [user, profile, profileLoading]);

  function onAvatar(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  }

  async function onSubmit(event) {
    event.preventDefault();
    setMessage("Guardando...");
    setMessageType("");
    try {
      let nextUrl = avatarUrl;
      if (!nextUrl && typeof preview === "string" && preview.startsWith("http")) nextUrl = preview;
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop();
        const path = `avatars/${user.id}-${Date.now()}.${ext}`;
        nextUrl = await uploadProductFile(user.id, avatarFile, { path, upsert: true });
      }
      await saveProfile({
        id: user.id,
        full_name: fullName.trim(),
        bio: bio.trim(),
        avatar_url: nextUrl,
        updated_at: new Date().toISOString(),
      });
      setAvatarFile(null);
      setAvatarUrl(nextUrl);
      await refreshProfile();
      setMessage("Perfil actualizado correctamente");
      setMessageType("success");
    } catch (err) {
      setMessage(`Error: ${err.message}`);
      setMessageType("error");
    }
  }

  return (
    <Layout footer={false}>
      <main className="container page page-form">
        <h1 className="page-title">Mi Perfil</h1>
        <p className="page-subtitle">Actualiza tu información pública.</p>
        {!ready && <div className="page-loading">Cargando perfil...</div>}
        {ready && (
          <form onSubmit={onSubmit}>
            <div className="avatar-wrap">
              <img src={preview} alt="" />
              <div>
                <label className="btn btn-outline" style={{ cursor: "pointer" }}>
                  Cambiar foto
                  <input type="file" accept="image/*" hidden onChange={onAvatar} />
                </label>
              </div>
            </div>
            <div className="field">
              <label htmlFor="fullName">Nombre completo</label>
              <input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Tu nombre" />
            </div>
            <div className="field">
              <label htmlFor="email">Correo</label>
              <input id="email" type="email" value={user.email || ""} disabled />
            </div>
            <div className="field">
              <label htmlFor="bio">Descripción</label>
              <textarea id="bio" rows={4} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Cuéntale a los demás sobre ti..." />
            </div>
            <button type="submit" className="btn btn-primary">Guardar cambios</button>
            {message && <p className={`form-message ${messageType}`}>{message}</p>}
          </form>
        )}
      </main>
    </Layout>
  );
}
