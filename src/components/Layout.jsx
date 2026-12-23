import Footer from "./Footer";
import Header from "./Header";

export default function Layout({ children, footer = true }) {
  return (
    <>
      <Header />
      {children}
      {footer && <Footer />}
    </>
  );
}
