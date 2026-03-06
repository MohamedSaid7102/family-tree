// Family Tree Application

// State management
let nodes = [];
let nextId = 1;
let isSpacePressed = false;
let isPanning = false;
let isDraggingNode = false;
let draggedNode = null;
let lastX = 0;
let lastY = 0;
let offsetX = 0;
let offsetY = 0;
let scale = 1;
let minScale = 0.3;
let maxScale = 2;
let canvasOffsetX = 0;
let canvasOffsetY = 0;

// DOM elements
const app = document.getElementById('app');

// Load saved data from localStorage
function loadFromStorage() {
    const saved = localStorage.getItem('familyTree');
    if (saved) {
        const data = JSON.parse(saved);
        nodes = data.nodes || [];
        nextId = data.nextId || 1;
        canvasOffsetX = data.canvasOffsetX || 0;
        canvasOffsetY = data.canvasOffsetY || 0;
        scale = data.scale || 1;
    }
}

// Save data to localStorage
function saveToStorage() {
    const data = {
        nodes: nodes,
        nextId: nextId,
        canvasOffsetX: canvasOffsetX,
        canvasOffsetY: canvasOffsetY,
        scale: scale
    };
    localStorage.setItem('familyTree', JSON.stringify(data));
}

// Initialize the application
function init() {
    loadFromStorage();
    render();
    setupEventListeners();
}

// Render the entire application
function render() {
    const container = document.createElement('div');
    container.className = 'tree-container';
    container.id = 'tree-container';
    
    // Create floating input
    const floatingInput = document.createElement('div');
    floatingInput.className = 'floating-input';
    floatingInput.innerHTML = `
        <input type="text" id="person-name" placeholder="Enter name" />
        <input type="text" id="person-note" placeholder="Enter note" />
        <button id="add-root">Add Root Person</button>
        <button id="clear-all" style="background: #f44336;">Clear All</button>
        <button id="organize-tree" style="background: #2196F3;">Organize Tree</button>
    `;
    
    container.appendChild(floatingInput);
    
    // Create canvas wrapper for transformations
    const canvas = document.createElement('div');
    canvas.className = 'tree-canvas';
    canvas.id = 'tree-canvas';
    canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
    canvas.style.transformOrigin = '0 0';
    canvas.style.position = 'absolute';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    
    // Create SVG for connections
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '1';
    
    // Add arrow marker definition
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    marker.setAttribute('id', 'arrowhead');
    marker.setAttribute('markerWidth', '10');
    marker.setAttribute('markerHeight', '10');
    marker.setAttribute('refX', '9');
    marker.setAttribute('refY', '5');
    marker.setAttribute('orient', 'auto');
    
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    arrow.setAttribute('points', '0 0, 10 5, 0 10');
    arrow.setAttribute('fill', '#666');
    
    marker.appendChild(arrow);
    defs.appendChild(marker);
    svg.appendChild(defs);
    
    canvas.appendChild(svg);
    
    // Add all nodes to canvas
    nodes.forEach(node => {
        const nodeElement = createNodeElement(node);
        canvas.appendChild(nodeElement);
    });
    
    container.appendChild(canvas);
    
    // Clear app and render new content
    app.innerHTML = '';
    app.appendChild(container);
    
    // Update connections after nodes are placed
    setTimeout(updateConnections, 10);
}

// Create a node element
function createNodeElement(node) {
    const div = document.createElement('div');
    div.className = 'node';
    div.id = `node-${node.id}`;
    div.style.left = node.x + 'px';
    div.style.top = node.y + 'px';
    div.setAttribute('data-id', node.id);
    
    div.innerHTML = `
        <div class="node-name">${node.name}</div>
        <div class="node-note">${node.note}</div>
        <button class="delete-node" style="position:absolute; top:-8px; right:-8px; background:#f44336; color:white; border:none; border-radius:50%; width:24px; height:24px; cursor:pointer; display:none; font-size:16px; line-height:1; z-index:10;">×</button>
    `;
    
    // Delete button functionality
    const deleteBtn = div.querySelector('.delete-node');
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteNode(node.id);
    });
    
    // Show/hide delete button on hover
    div.addEventListener('mouseenter', () => {
        deleteBtn.style.display = 'block';
    });
    
    div.addEventListener('mouseleave', () => {
        deleteBtn.style.display = 'none';
    });
    
    // Mouse events for node - CLICK AND DRAG TO MOVE
    div.addEventListener('mousedown', (e) => {
        if (e.button === 0) { // Left click only
            e.stopPropagation();
            
            // Start dragging
            isDraggingNode = true;
            draggedNode = node;
            
            // Calculate offset from mouse to node corner
            const rect = div.getBoundingClientRect();
            const canvasRect = document.getElementById('tree-canvas').getBoundingClientRect();
            
            offsetX = (e.clientX - rect.left) / scale;
            offsetY = (e.clientY - rect.top) / scale;
            
            div.style.cursor = 'grabbing';
            div.style.zIndex = '1000';
            div.style.boxShadow = '0 8px 20px rgba(0,0,0,0.3)';
        }
    });
    
    // Right click for context menu
    div.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showContextMenu(e, node);
    });
    
    // Touch events for mobile
    div.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (e.touches.length === 1) {
            // Start dragging
            isDraggingNode = true;
            draggedNode = node;
            
            const rect = div.getBoundingClientRect();
            const touch = e.touches[0];
            const canvasRect = document.getElementById('tree-canvas').getBoundingClientRect();
            
            offsetX = (touch.clientX - rect.left) / scale;
            offsetY = (touch.clientY - rect.top) / scale;
            
            // Set timer for long press (show context menu)
            touchTimeout = setTimeout(() => {
                if (isDraggingNode) {
                    showContextMenu(e, node);
                }
            }, 800);
        }
    });
    
    div.addEventListener('touchend', (e) => {
        e.preventDefault();
        clearTimeout(touchTimeout);
        
        // If not dragging for long, treat as click
        if (!isDraggingNode) {
            showNodeInfo(node);
        }
        
        isDraggingNode = false;
        draggedNode = null;
        
        // Reset node styling
        div.style.cursor = 'default';
        div.style.zIndex = '2';
        div.style.boxShadow = '';
    });
    
    div.addEventListener('touchmove', (e) => {
        e.preventDefault();
        clearTimeout(touchTimeout);
    });
    
    return div;
}

// Handle mouse move for dragging nodes
document.addEventListener('mousemove', (e) => {
    if (isDraggingNode && draggedNode) {
        e.preventDefault();
        
        const canvas = document.getElementById('tree-canvas');
        const canvasRect = canvas.getBoundingClientRect();
        
        const newX = (e.clientX - canvasRect.left - offsetX * scale) / scale;
        const newY = (e.clientY - canvasRect.top - offsetY * scale) / scale;
        
        draggedNode.x = Math.max(0, newX);
        draggedNode.y = Math.max(0, newY);
        
        const nodeElement = document.getElementById(`node-${draggedNode.id}`);
        if (nodeElement) {
            nodeElement.style.left = draggedNode.x + 'px';
            nodeElement.style.top = draggedNode.y + 'px';
        }
        
        updateConnections();
    } else if (isPanning && isSpacePressed) {
        e.preventDefault();
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        
        canvasOffsetX += dx;
        canvasOffsetY += dy;
        
        const canvas = document.getElementById('tree-canvas');
        if (canvas) {
            canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
        }
        
        lastX = e.clientX;
        lastY = e.clientY;
    }
});

document.addEventListener('mouseup', () => {
    if (isDraggingNode) {
        isDraggingNode = false;
        draggedNode = null;
        
        // Reset node styling
        document.querySelectorAll('.node').forEach(node => {
            node.style.cursor = 'default';
            node.style.zIndex = '2';
            node.style.boxShadow = '';
        });
        
        saveToStorage();
    }
    
    if (isPanning) {
        isPanning = false;
        saveToStorage();
    }
});

// Update connection lines
function updateConnections() {
    const svg = document.querySelector('svg');
    if (!svg) return;
    
    // Clear existing lines but keep defs
    while (svg.childNodes.length > 1) {
        if (svg.lastChild.tagName === 'line') {
            svg.removeChild(svg.lastChild);
        } else {
            break;
        }
    }
    
    // Draw new connections
    nodes.forEach(node => {
        if (node.parentId) {
            const parent = nodes.find(n => n.id === node.parentId);
            if (parent) {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', parent.x + 85);
                line.setAttribute('y1', parent.y + 45);
                line.setAttribute('x2', node.x + 85);
                line.setAttribute('y2', node.y);
                line.setAttribute('stroke', '#666');
                line.setAttribute('stroke-width', '2');
                line.setAttribute('marker-end', 'url(#arrowhead)');
                svg.appendChild(line);
            }
        }
    });
}

// Show context menu with SHOW INFO option
function showContextMenu(event, node) {
    const existingMenu = document.querySelector('.context-menu');
    if (existingMenu) existingMenu.remove();
    
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.position = 'fixed';
    menu.style.left = event.clientX + 'px';
    menu.style.top = event.clientY + 'px';
    
    menu.innerHTML = `
        <div onclick="showNodeInfoFromMenu(${node.id}); this.parentElement.remove();">📄 Show Info</div>
        <div onclick="addChildNode(${node.id}); this.parentElement.remove();">➕ Add Child</div>
        <div onclick="editNode(${node.id}); this.parentElement.remove();">✏️ Edit</div>
        <div onclick="deleteNode(${node.id}); this.parentElement.remove();">❌ Delete</div>
    `;
    
    document.body.appendChild(menu);
    
    // Remove menu when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function removeMenu() {
            menu.remove();
            document.removeEventListener('click', removeMenu);
        }, { once: true });
    }, 100);
}

// Show node info from menu
function showNodeInfoFromMenu(nodeId) {
    const node = nodes.find(n => n.id === nodeId);
    if (node) {
        showNodeInfo(node);
    }
}

// Show node info
function showNodeInfo(node) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    
    const popup = document.createElement('div');
    popup.className = 'popup';
    popup.innerHTML = `
        <h3>${node.name}</h3>
        <p>${node.note}</p>
        <button onclick="this.closest('.popup').remove(); document.querySelector('.overlay').remove();">Close</button>
    `;
    
    overlay.addEventListener('click', () => {
        overlay.remove();
        popup.remove();
    });
    
    document.body.appendChild(overlay);
    document.body.appendChild(popup);
}

// Delete node and children
function deleteNode(nodeId) {
    if (confirm('Delete this person and all their descendants?')) {
        const nodesToDelete = [nodeId];
        let i = 0;
        while (i < nodesToDelete.length) {
            const currentId = nodesToDelete[i];
            const children = nodes.filter(n => n.parentId === currentId).map(c => c.id);
            nodesToDelete.push(...children);
            i++;
        }
        
        nodes = nodes.filter(n => !nodesToDelete.includes(n.id));
        saveToStorage();
        render();
    }
}

// Edit node
function editNode(nodeId) {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    
    const newName = prompt('Enter new name:', node.name);
    if (newName !== null && newName.trim()) {
        node.name = newName.trim();
    }
    
    const newNote = prompt('Enter new note:', node.note);
    if (newNote !== null) {
        node.note = newNote.trim() || 'No note';
    }
    
    saveToStorage();
    render();
}

// Add root node
function addRootNode() {
    const nameInput = document.getElementById('person-name');
    const noteInput = document.getElementById('person-note');
    
    const name = nameInput.value.trim();
    const note = noteInput.value.trim();
    
    if (!name) {
        alert('Please enter a name');
        return;
    }
    
    // Find a good position for new root
    let y = 100;
    const existingRoots = nodes.filter(n => !n.parentId);
    if (existingRoots.length > 0) {
        y = Math.max(...existingRoots.map(r => r.y)) + 250;
    }
    
    const newNode = {
        id: nextId++,
        name: name,
        note: note || 'No note',
        x: 200 + (existingRoots.length * 400),
        y: y,
        parentId: null
    };
    
    nodes.push(newNode);
    
    nameInput.value = '';
    noteInput.value = '';
    
    saveToStorage();
    render();
}

// Add child node
function addChildNode(parentId) {
    const name = prompt('Enter child name:');
    if (!name) return;
    
    const note = prompt('Enter note for this person:');
    
    const parent = nodes.find(n => n.id === parentId);
    if (!parent) return;
    
    // Find position for new child
    const siblings = nodes.filter(n => n.parentId === parentId);
    const newX = parent.x + (siblings.length * 350) - ((siblings.length) * 175);
    const newY = parent.y + 250;
    
    const newNode = {
        id: nextId++,
        name: name,
        note: note || 'No note',
        x: newX,
        y: newY,
        parentId: parentId
    };
    
    nodes.push(newNode);
    
    saveToStorage();
    render();
}

// Organize tree with LOTS of space
function organizeTree() {
    const roots = nodes.filter(n => !n.parentId);
    
    // Position roots with lots of space
    roots.forEach((root, index) => {
        root.x = 200 + (index * 500); // Lots of horizontal space
        root.y = 100;
        organizeChildren(root, root.x, root.y + 300); // Lots of vertical space
    });
    
    saveToStorage();
    render();
}

// Recursively organize children with lots of space
function organizeChildren(parent, startX, startY) {
    const children = nodes.filter(n => n.parentId === parent.id);
    
    children.forEach((child, index) => {
        child.x = startX + (index * 400) - ((children.length - 1) * 200); // Lots of space
        child.y = startY;
        organizeChildren(child, child.x, child.y + 300); // Lots of vertical space
    });
}

// Clear all nodes
function clearAll() {
    if (confirm('Clear entire family tree?')) {
        nodes = [];
        nextId = 1;
        canvasOffsetX = 0;
        canvasOffsetY = 0;
        scale = 1;
        saveToStorage();
        render();
    }
}

// Setup event listeners
function setupEventListeners() {
    const container = document.getElementById('tree-container');
    
    // Keyboard events for space bar
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && !isSpacePressed) {
            e.preventDefault();
            isSpacePressed = true;
            container.style.cursor = 'grab';
        }
        
        // Zoom with Ctrl/Cmd + Plus/Minus
        if (e.ctrlKey || e.metaKey) {
            if (e.key === '=' || e.key === '+') {
                e.preventDefault();
                zoomIn();
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                zoomOut();
            } else if (e.key === '0') {
                e.preventDefault();
                resetZoom();
            }
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            isSpacePressed = false;
            container.style.cursor = 'default';
        }
    });
    
    // Mouse wheel for scrolling (vertical and horizontal)
    container.addEventListener('wheel', (e) => {
        if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            
            if (e.shiftKey) {
                // Horizontal scroll
                canvasOffsetX -= e.deltaY * 2;
            } else {
                // Vertical scroll
                canvasOffsetY -= e.deltaY * 2;
            }
            
            const canvas = document.getElementById('tree-canvas');
            if (canvas) {
                canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
            }
            
            saveToStorage();
        }
    });
    
    // Mouse wheel for zoom (with Ctrl)
    container.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            const newScale = scale + delta;
            if (newScale >= minScale && newScale <= maxScale) {
                scale = newScale;
                const canvas = document.getElementById('tree-canvas');
                if (canvas) {
                    canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
                }
                saveToStorage();
            }
        }
    });
    
    // Canvas panning with space + drag
    container.addEventListener('mousedown', (e) => {
        if (isSpacePressed && e.button === 0) {
            e.preventDefault();
            isPanning = true;
            lastX = e.clientX;
            lastY = e.clientY;
            container.style.cursor = 'grabbing';
        }
    });
    
    // Button clicks
    document.addEventListener('click', (e) => {
        if (e.target.id === 'add-root') {
            addRootNode();
        } else if (e.target.id === 'clear-all') {
            clearAll();
        } else if (e.target.id === 'organize-tree') {
            organizeTree();
        }
    });
}

// Zoom functions
function zoomIn() {
    if (scale < maxScale) {
        scale = Math.min(scale + 0.1, maxScale);
        const canvas = document.getElementById('tree-canvas');
        if (canvas) {
            canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
        }
        saveToStorage();
    }
}

function zoomOut() {
    if (scale > minScale) {
        scale = Math.max(scale - 0.1, minScale);
        const canvas = document.getElementById('tree-canvas');
        if (canvas) {
            canvas.style.transform = `translate(${canvasOffsetX}px, ${canvasOffsetY}px) scale(${scale})`;
        }
        saveToStorage();
    }
}

function resetZoom() {
    scale = 1;
    canvasOffsetX = 0;
    canvasOffsetY = 0;
    const canvas = document.getElementById('tree-canvas');
    if (canvas) {
        canvas.style.transform = `translate(0px, 0px) scale(1)`;
    }
    saveToStorage();
    render();
}

// Make functions global
window.addChildNode = addChildNode;
window.deleteNode = deleteNode;
window.editNode = editNode;
window.showNodeInfoFromMenu = showNodeInfoFromMenu;

// Start the application
init();
