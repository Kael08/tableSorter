import React, { useState, useEffect, useCallback, useRef } from 'react';
import './Panel.css';
import { getItems, selectItem, addItem } from '../services/api';
import { saveToLocalStorage, loadFromLocalStorage } from '../utils/localStorage';

const LeftPanel = () => {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [newItemId, setNewItemId] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const observerRef = useRef(null);
  const lastItemElementRef = useCallback(node => {
    if (isLoading) return;
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    if (node) observerRef.current.observe(node);
  }, [isLoading, hasMore]);

  const loadItems = useCallback(async (pageNum = 1, searchTerm = '') => {
    setIsLoading(true);
    try {
      const data = await getItems(pageNum, 20, searchTerm, true);
      if (pageNum === 1) {
        setItems(data.items);
      } else {
        setItems(prev => [...prev, ...data.items]);
      }
      setHasMore(data.hasMore);
    } catch (error) {
      console.error('Error loading items:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setPage(1);
    setItems([]);
    loadItems(1, search);
  }, [search, loadItems]);

  useEffect(() => {
    if (page > 1) {
      loadItems(page, search);
    }
  }, [page, search, loadItems]);

  const handleSelect = async (itemId) => {
    try {
      await selectItem(itemId);
      setItems(prev => prev.filter(item => item.id !== itemId));
      const selected = loadFromLocalStorage('selectedItems', []);
      if (!selected.includes(itemId)) {
        saveToLocalStorage('selectedItems', [...selected, itemId]);
      }
    } catch (error) {
      console.error('Error selecting item:', error);
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newItemId || isNaN(newItemId)) {
      alert('Пожалуйста, введите корректный ID');
      return;
    }

    setIsAdding(true);
    try {
      await addItem(parseInt(newItemId));
      setNewItemId('');
      setPage(1);
      setItems([]);
      await loadItems(1, search);
      alert('Элемент будет добавлен в течение 10 секунд');
    } catch (error) {
      console.error('Error adding item:', error);
      alert('Ошибка при добавлении элемента');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="panel left-panel">
      <div className="panel-header">
        <h2>Все элементы</h2>
        <div className="panel-controls">
          <input
            type="text"
            placeholder="Поиск по ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <form onSubmit={handleAddItem} className="add-item-form">
          <input
            type="number"
            placeholder="Новый ID..."
            value={newItemId}
            onChange={(e) => setNewItemId(e.target.value)}
            className="add-item-input"
          />
          <button type="submit" disabled={isAdding} className="add-item-button">
            {isAdding ? 'Добавление...' : 'Добавить'}
          </button>
        </form>
      </div>
      <div className="panel-content">
        {items.length === 0 && !isLoading && (
          <div className="empty-state">Нет элементов для отображения</div>
        )}
        {items.map((item, index) => {
          if (items.length === index + 1) {
            return (
              <div
                key={item.id}
                ref={lastItemElementRef}
                className="item-card"
                onClick={() => handleSelect(item.id)}
              >
                <div className="item-id">ID: {item.id}</div>
                <button className="select-button">Выбрать</button>
              </div>
            );
          } else {
            return (
              <div
                key={item.id}
                className="item-card"
                onClick={() => handleSelect(item.id)}
              >
                <div className="item-id">ID: {item.id}</div>
                <button className="select-button">Выбрать</button>
              </div>
            );
          }
        })}
        {isLoading && <div className="loading">Загрузка...</div>}
      </div>
    </div>
  );
};

export default LeftPanel;


