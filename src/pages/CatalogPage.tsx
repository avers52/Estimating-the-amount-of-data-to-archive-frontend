import React, { useEffect, useState } from 'react';
import { Row, Col, Spinner, Button, Alert, Form } from 'react-bootstrap';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchAlgorithmsThunk, deleteAlgorithmThunk, PAGE_SIZE } from '../store/slices/algoSlice';
import { setMinRatio } from '../store/slices/filterSlice';
import { AlgorithmCard } from '../components/AlgorithmCard';
import { FilterBar } from '../components/FilterBar';
import { NavigationBar, PageType } from '../components/NavigationBar';

interface CatalogPageProps {
  onSelectAlgorithm?: (id: number) => void;
  onPageChange: (page: PageType) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({ onSelectAlgorithm, onPageChange }) => {
  const dispatch = useAppDispatch();
  const { items, loading, total, queryMs, error } = useAppSelector((state) => state.algorithms);
  const minRatio = useAppSelector((state) => state.filter.minRatio);

  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const { isAuthenticated } = useAppSelector(state => state.auth);

  useEffect(() => {
    dispatch(fetchAlgorithmsThunk({ minRatio, page }));
  }, [dispatch, minRatio, page, isAuthenticated]);

  useEffect(() => { setPageInput(String(page)); }, [page]);
  useEffect(() => {
    if (!loading && !error && page > pageCount) setPage(pageCount);
  }, [page, pageCount, loading, error]);

  const handleFilterChange = (ratio: number) => {
    setPage(1);
    dispatch(setMinRatio(ratio));
    if (ratio === minRatio && page === 1) dispatch(fetchAlgorithmsThunk({ minRatio, page: 1 }));
  };

  const handleDelete = async (id: number) => {
    const result = await dispatch(deleteAlgorithmThunk(id));
    if (deleteAlgorithmThunk.fulfilled.match(result)) dispatch(fetchAlgorithmsThunk({ minRatio, page }));
  };

  return (
    <div className="app-shell">
      {/* Прокручиваемый контент каталога */}
      <div className="p-3 p-md-4 flex-grow-1" style={{ overflowY: 'auto' }}>
        <div className="mb-3">
          <h4 style={{ fontWeight: 800, color: '#0f172a', fontSize: '20px', marginBottom: '2px' }}>
            Каталог алгоритмов сжатия
          </h4>
          <p className="text-muted" style={{ fontSize: '12.5px', margin: 0 }}>
            Просмотр и фильтрация характеристик компрессии
          </p>
        </div>

        <FilterBar initialRatio={minRatio} onFilterChange={handleFilterChange} loading={loading} />

        <div className="small text-muted mb-2" aria-live="polite">
          Найдено: {total.toLocaleString('ru-RU')} · по {PAGE_SIZE} на странице
          {queryMs !== null && <> · БД: {queryMs.toFixed(2)} мс (выборка + подсчёт)</>}
        </div>
        {import.meta.env.VITE_FORCE_MOCK === 'true' && <Alert variant="warning" className="py-2 small">Демонстрационный режим без БД и Redis</Alert>}
        {error ? (
          <Alert variant="danger">{String(error)} <Button size="sm" variant="outline-danger" onClick={() => dispatch(fetchAlgorithmsThunk({ minRatio, page }))}>Повторить</Button></Alert>
        ) : loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" style={{ color: '#2ec4b6' }} />
            <div className="small text-muted mt-2">Загрузка алгоритмов...</div>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-5 text-muted small">
            Нет алгоритмов со степенью сжатия выше {minRatio}x
          </div>
        ) : (
          /* Адаптивная сетка:
             xs=1 (<576px) -> 1 колонка
             sm=2 (>=576px) -> 2 колонки
             md=3 (>=768px) -> 3 колонки
             lg=4 (>=992px) -> 4 колонки */
          <Row xs={2} md={3} lg={4} className="g-2 g-md-3 pb-3">
            {items.map((algo) => (
              <Col key={algo.algorithm_id}>
                <AlgorithmCard
                  algorithm={algo}
                  onSelect={onSelectAlgorithm}
                  onDelete={handleDelete}
                />
              </Col>
            ))}
          </Row>
        )}
        {!error && total > 0 && (
          <div className="d-flex flex-wrap justify-content-center align-items-center gap-2 pb-3">
            <Button size="sm" variant="outline-secondary" disabled={loading || page === 1} onClick={() => setPage(1)}>«</Button>
            <Button size="sm" variant="outline-secondary" disabled={loading || page === 1} onClick={() => setPage(p => p - 1)}>Назад</Button>
            <span className="small">{page} / {pageCount.toLocaleString('ru-RU')}</span>
            <Button size="sm" variant="outline-secondary" disabled={loading || page >= pageCount} onClick={() => setPage(p => p + 1)}>Далее</Button>
            <Button size="sm" variant="outline-secondary" disabled={loading || page >= pageCount} onClick={() => setPage(pageCount)}>»</Button>
            <Form onSubmit={e => { e.preventDefault(); const target = Number(pageInput); if (Number.isInteger(target) && target >= 1 && target <= pageCount) setPage(target); }} className="d-flex gap-1">
              <Form.Control aria-label="Номер страницы" size="sm" type="number" min={1} max={pageCount} value={pageInput} onChange={e => setPageInput(e.target.value)} style={{ width: 85 }} disabled={loading}/>
              <Button size="sm" type="submit" variant="outline-secondary" disabled={loading}>Перейти</Button>
            </Form>
          </div>
        )}
      </div>

      <NavigationBar currentPage="catalog" onPageChange={onPageChange} darkTheme={false} />
    </div>
  );
};