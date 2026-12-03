import './styles/App.css';
import AppRoutes from "./routes";
import Footer from "./components/footer/Footer";

function App() {
  return (
    <div className="App">
      <AppRoutes />
      <div className='footer-component'>
        <Footer />
      </div>
    </div>
  );
}

export default App;
