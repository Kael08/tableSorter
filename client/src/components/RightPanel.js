import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import './Panel.css';
import { getSelectedItems, deselectItem, reorderItems } from '../services/api';
import { saveToLocalStorage, loadFromLocalStorage } from '../utils/localStorage';

const RightPanel = () => {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [allSelectedItems, setAllSelectedItems] = useState([]);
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

  useEffect(() => {
    const loadInitialState = async () => {
      const savedOrder = loadFromLocalStorage('selectedItemsOrder', []);
      
      if (savedOrder.length > 0) {
        setAllSelectedItems(savedOrder);
        try {
          await reorderItems(savedOrder);
        } catch (error) {
          console.error('Error syncing order with server:', error);
        }
      }
    };
    
    loadInitialState();
  }, []);

  const loadItems = useCallback(async (pageNum = 1, searchTerm = '') => {
    setIsLoading(true);
    try {
      const data = await getSelectedItems(pageNum, 20, searchTerm);
      if (pageNum === 1) {
        setItems(data.items);
      } else {
        setItems(prev => [...prev, ...data.items]);
      }
      setHasMore(data.hasMore);
    } catch (error) {
      console.error('Error loading selected items:', error);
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

  useEffect(() => {
    const interval = setInterval(() => {
      if (page === 1 && !search) {
        loadItems(1, '');
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [page, search, loadItems]);

  const handleDeselect = async (itemId) => {
    try {
      await deselectItem(itemId);
      setItems(prev => prev.filter(item => item.id !== itemId));
      const selected = loadFromLocalStorage('selectedItems', []);
      const updated = selected.filter(id => id !== itemId);
      saveToLocalStorage('selectedItems', updated);
      
      const order = loadFromLocalStorage('selectedItemsOrder', []);
      const updatedOrder = order.filter(id => id !== itemId);
      saveToLocalStorage('selectedItemsOrder', updatedOrder);
    } catch (error) {
      console.error('Error deselecting item:', error);
    }
  };

  const handleDragEnd = async (result) => {
    if (!result.destination) return;
    if (result.source.index === result.destination.index) return;

    const itemsArray = Array.from(items);
    const [reorderedItem] = itemsArray.splice(result.source.index, 1);
    itemsArray.splice(result.destination.index, 0, reorderedItem);

    setItems(itemsArray);

    const currentOrder = loadFromLocalStorage('selectedItemsOrder', []);
    
    if (search) {
      const visibleIds = itemsArray.map(item => item.id);
      const otherIds = currentOrder.filter(id => !visibleIds.includes(id));
      const newOrder = [...visibleIds, ...otherIds];
      
      saveToLocalStorage('selectedItemsOrder', newOrder);
      setAllSelectedItems(newOrder);
      
      try {
        await reorderItems(newOrder);
      } catch (error) {
        console.error('Error reordering items:', error);
      }
    } else {
      const visibleIds = itemsArray.map(item => item.id);
      const otherIds = currentOrder.filter(id => !visibleIds.includes(id));
      const newOrder = [...visibleIds, ...otherIds];
      
      saveToLocalStorage('selectedItemsOrder', newOrder);
      setAllSelectedItems(newOrder);
      
      try {
        await reorderItems(newOrder);
      } catch (error) {
        console.error('Error reordering items:', error);
      }
    }
  };

  return (
    <div className="panel right-panel">
      <div className="panel-header">
        <h2>Выбранные элементы</h2>
        <div className="panel-controls">
          <input
            type="text"
            placeholder="Поиск по ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
      </div>
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="selected-items">
          {(provided) => (
            <div
              {...provided.droppableProps}
              ref={provided.innerRef}
              className="panel-content"
            >
              {items.length === 0 && !isLoading && (
                <div className="empty-state">Нет выбранных элементов</div>
              )}
              {items.map((item, index) => {
                const itemContent = (
                  <div
                    className="item-card selected"
                    onClick={() => handleDeselect(item.id)}
                  >
                    <div className="item-id">ID: {item.id}</div>
                    <button className="deselect-button">Убрать</button>
                  </div>
                );

                if (items.length === index + 1) {
                  return (
                    <div key={item.id} ref={lastItemElementRef}>
                      <Draggable draggableId={String(item.id)} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            style={{
                              ...provided.draggableProps.style,
                              opacity: snapshot.isDragging ? 0.8 : 1,
                            }}
                          >
                            {itemContent}
                          </div>
                        )}
                      </Draggable>
                    </div>
                  );
                } else {
                  return (
                    <Draggable key={item.id} draggableId={String(item.id)} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          style={{
                            ...provided.draggableProps.style,
                            opacity: snapshot.isDragging ? 0.8 : 1,
                          }}
                        >
                          {itemContent}
                        </div>
                      )}
                    </Draggable>
                  );
                }
              })}
              {provided.placeholder}
              {isLoading && <div className="loading">Загрузка...</div>}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
};

export default RightPanel;

