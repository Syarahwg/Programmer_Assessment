import Navbar from './Navbar';
import Sidebar from './Sidebar';
import './Layout.css';

function Layout({ children, hideSidebar = false }) {
  return (
    <div className="layout">
      <Navbar />
      <div className="layout__body">
        {!hideSidebar && <Sidebar />}
        <main className="layout__main">
          {children}
        </main>
      </div>
    </div>
  );
}

export default Layout;
