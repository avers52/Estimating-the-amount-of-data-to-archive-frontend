import { useState } from 'react';
import { NavigationBar, PageType } from './components/NavigationBar';
import { CatalogPage } from './pages/CatalogPage';
import { FeedPage } from './pages/FeedPage';
import { AddAlgorithmPage } from './pages/AddAlgorithmPage';
import { AuthPage } from './pages/AuthPage';

export function App() {
  const [currentPage, setCurrentPage] = useState<PageType>('catalog');
  const [selectedAlgoId, setSelectedAlgoId] = useState<number | undefined>(undefined);

  const handleSelectAlgorithm = (id: number) => {
    setSelectedAlgoId(id);
    setCurrentPage('feed');
  };

  const handlePageChange = (page: PageType) => {
    if (page === 'feed') {
      setSelectedAlgoId(undefined);
    }
    setCurrentPage(page);
  };

  return (
    <div className="app-wrapper">
      {currentPage === 'catalog' && (
        <CatalogPage
          onSelectAlgorithm={handleSelectAlgorithm}
          onPageChange={handlePageChange}
        />
      )}

      {currentPage === 'feed' && (
        <div className="app-shell app-shell--feed">
          <div className="feed-stage">
            <FeedPage targetAlgorithmId={selectedAlgoId} />
          </div>
          <NavigationBar currentPage="feed" onPageChange={handlePageChange} darkTheme={true} />
        </div>
      )}

      {currentPage === 'add' && (
        <div className="app-shell">
          <div className="page-scroll p-3 p-md-4">
            <div className="form-content">
              <AddAlgorithmPage onPublished={() => handlePageChange('catalog')} />
            </div>
          </div>
          <NavigationBar currentPage="add" onPageChange={handlePageChange} darkTheme={false} />
        </div>
      )}

      {currentPage === 'auth' && (
        <div className="app-shell">
          <div className="page-scroll auth-scroll p-3">
            <div className="form-content">
              <AuthPage onSuccess={() => handlePageChange('catalog')} />
            </div>
          </div>
          <NavigationBar currentPage="auth" onPageChange={handlePageChange} darkTheme={false} />
        </div>
      )}
    </div>
  );
}

export default App;
