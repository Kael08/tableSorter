const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let allItems = [];
let selectedItems = [];
let selectedItemsOrder = [];

function initializeItems() {
  allItems = [];
  for (let i = 1; i <= 1000000; i++) {
    allItems.push({ id: i });
  }
  console.log(`Initialized ${allItems.length} items`);
}

initializeItems();

class RequestQueue {
  constructor() {
    this.queue = new Map();
    this.processing = false;
  }

  add(key, handler) {
    if (!this.queue.has(key)) {
      this.queue.set(key, handler);
    }
    this.process();
  }

  async process() {
    if (this.processing || this.queue.size === 0) return;
    
    this.processing = true;
    const handlers = Array.from(this.queue.values());
    this.queue.clear();
    
    for (const handler of handlers) {
      try {
        await handler();
      } catch (error) {
        console.error('Error processing queue:', error);
      }
    }
    
    this.processing = false;
    
    if (this.queue.size > 0) {
      setTimeout(() => this.process(), 0);
    }
  }
}

const addQueue = new RequestQueue();
const getQueue = new RequestQueue();
const updateQueue = new RequestQueue();

let addBatch = [];
let addBatchTimer = null;

function flushAddBatch() {
  if (addBatch.length === 0) return;
  
  const itemsToAdd = [...addBatch];
  addBatch = [];
  
  itemsToAdd.forEach(item => {
    const exists = allItems.find(i => i.id === item.id);
    if (!exists) {
      allItems.push(item);
    }
  });
  
  console.log(`Added ${itemsToAdd.length} items. Total items: ${allItems.length}`);
  addBatchTimer = null;
}

let getBatch = [];
let getBatchTimer = null;

function flushGetBatch() {
  if (getBatch.length === 0) return;
  
  const callbacks = [...getBatch];
  getBatch = [];
  
  callbacks.forEach(callback => {
    try {
      callback();
    } catch (error) {
      console.error('Error in get batch callback:', error);
    }
  });
  
  getBatchTimer = null;
}

let updateBatch = [];
let updateBatchTimer = null;

function flushUpdateBatch() {
  if (updateBatch.length === 0) return;
  
  const updates = [...updateBatch];
  updateBatch = [];
  
  updates.forEach(update => {
    if (update.type === 'select') {
      if (!selectedItems.find(item => item.id === update.itemId)) {
        const item = allItems.find(i => i.id === update.itemId);
        if (item) {
          selectedItems.push(item);
          selectedItemsOrder.push(update.itemId);
        }
      }
    } else if (update.type === 'deselect') {
      const index = selectedItems.findIndex(item => item.id === update.itemId);
      if (index !== -1) {
        selectedItems.splice(index, 1);
        const orderIndex = selectedItemsOrder.indexOf(update.itemId);
        if (orderIndex !== -1) {
          selectedItemsOrder.splice(orderIndex, 1);
        }
      }
    } else if (update.type === 'reorder') {
      selectedItemsOrder = [...update.order];
      const itemsMap = new Map(selectedItems.map(item => [item.id, item]));
      selectedItems = selectedItemsOrder
        .map(id => itemsMap.get(id))
        .filter(item => item !== undefined);
    }
  });
  
  console.log(`Updated ${updates.length} items. Selected: ${selectedItems.length}`);
  updateBatchTimer = null;
}

app.get('/api/items', (req, res) => {
  const { page = 1, limit = 20, search = '', excludeSelected = false } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  
  const key = `get-${pageNum}-${limitNum}-${search}-${excludeSelected}`;
  
  getQueue.add(key, () => {
    if (!getBatchTimer) {
      getBatchTimer = setTimeout(flushGetBatch, 1000);
    }
    
    getBatch.push(() => {
      let filtered = allItems;
      
      if (excludeSelected === 'true') {
        const selectedIds = new Set(selectedItems.map(item => item.id));
        filtered = filtered.filter(item => !selectedIds.has(item.id));
      }
      
      if (search) {
        const searchNum = parseInt(search);
        if (!isNaN(searchNum)) {
          filtered = filtered.filter(item => item.id.toString().includes(search));
        }
      }
      
      const start = (pageNum - 1) * limitNum;
      const end = start + limitNum;
      const paginated = filtered.slice(start, end);
      
      res.json({
        items: paginated,
        total: filtered.length,
        page: pageNum,
        limit: limitNum,
        hasMore: end < filtered.length
      });
    });
  });
});

app.get('/api/selected', (req, res) => {
  const { page = 1, limit = 20, search = '' } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  
  const key = `get-selected-${pageNum}-${limitNum}-${search}`;
  
  getQueue.add(key, () => {
    if (!getBatchTimer) {
      getBatchTimer = setTimeout(flushGetBatch, 1000);
    }
    
    getBatch.push(() => {
      let ordered = selectedItemsOrder
        .map(id => selectedItems.find(item => item.id === id))
        .filter(item => item !== undefined);
      
      if (search) {
        const searchNum = parseInt(search);
        if (!isNaN(searchNum)) {
          ordered = ordered.filter(item => item.id.toString().includes(search));
        }
      }
      
      const start = (pageNum - 1) * limitNum;
      const end = start + limitNum;
      const paginated = ordered.slice(start, end);
      
      res.json({
        items: paginated,
        total: ordered.length,
        page: pageNum,
        limit: limitNum,
        hasMore: end < ordered.length
      });
    });
  });
});

app.post('/api/items', (req, res) => {
  const { id } = req.body;
  
  if (!id || isNaN(id)) {
    return res.status(400).json({ error: 'Invalid ID' });
  }
  
  const key = `add-${id}`;
  
  addQueue.add(key, () => {
    addBatch.push({ id: parseInt(id) });
    
    if (!addBatchTimer) {
      addBatchTimer = setTimeout(flushAddBatch, 10000);
    }
    
    res.json({ success: true, message: 'Item will be added in batch' });
  });
});

app.post('/api/select', (req, res) => {
  const { itemId } = req.body;
  
  if (!itemId) {
    return res.status(400).json({ error: 'Item ID required' });
  }
  
  const key = `select-${itemId}`;
  
  updateQueue.add(key, () => {
    updateBatch.push({ type: 'select', itemId: parseInt(itemId) });
    
    if (!updateBatchTimer) {
      updateBatchTimer = setTimeout(flushUpdateBatch, 1000);
    }
    
    res.json({ success: true });
  });
});

app.post('/api/deselect', (req, res) => {
  const { itemId } = req.body;
  
  if (!itemId) {
    return res.status(400).json({ error: 'Item ID required' });
  }
  
  const key = `deselect-${itemId}`;
  
  updateQueue.add(key, () => {
    updateBatch.push({ type: 'deselect', itemId: parseInt(itemId) });
    
    if (!updateBatchTimer) {
      updateBatchTimer = setTimeout(flushUpdateBatch, 1000);
    }
    
    res.json({ success: true });
  });
});

app.post('/api/reorder', (req, res) => {
  const { order } = req.body;
  
  if (!Array.isArray(order)) {
    return res.status(400).json({ error: 'Order must be an array' });
  }
  
  const key = 'reorder';
  
  updateQueue.add(key, () => {
    updateBatch.push({ type: 'reorder', order: order.map(id => parseInt(id)) });
    
    if (!updateBatchTimer) {
      updateBatchTimer = setTimeout(flushUpdateBatch, 1000);
    }
    
    res.json({ success: true });
  });
});

app.get('/api/state', (req, res) => {
  const key = 'get-state';
  
  getQueue.add(key, () => {
    if (!getBatchTimer) {
      getBatchTimer = setTimeout(flushGetBatch, 1000);
    }
    
    getBatch.push(() => {
      res.json({
        selectedItems: selectedItems.map(item => item.id),
        selectedItemsOrder: selectedItemsOrder
      });
    });
  });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build/index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

