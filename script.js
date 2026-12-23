const API_URL = "https://dummyjson.com/products";

// ========================================
// COMMON NAVBAR
// ========================================

const pages = [
    { name: "Home", file: "index.html", page: "home" },
    { name: "Add Product", file: "add.html", page: "add" },
    { name: "Delete Product", file: "delete.html", page: "delete" },
    { name: "Search Product", file: "search.html", page: "search" },
    { name: "All Products", file: "products.html", page: "products" }
];

const navbar = document.getElementById("navbar");
const currentPage = document.body.dataset.page;

navbar.innerHTML = `
    <a href="index.html" class="brand">ProductHub</a>
    <div class="nav-links">
        ${pages.map(item => `
            <a href="${item.file}"
               class="${currentPage === item.page ? "active" : ""}">
                ${item.name}
            </a>
        `).join("")}
    </div>
`;

// ========================================
// COMMON API FUNCTION
// ========================================

async function apiRequest(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error(`API request failed (${response.status})`);
    }

    return await response.json();
}

// ========================================
// MESSAGE FUNCTION
// ========================================

function showMessage(message, type = "") {
    const element = document.getElementById("message");

    if (element) {
        element.textContent = message;
        element.className = type;
    }
}

// ========================================
// LOCAL STORAGE
// ========================================

function getAddedProducts() {
    return JSON.parse(
        localStorage.getItem("addedProducts") || "[]"
    );
}

function getDeletedIds() {
    return JSON.parse(
        localStorage.getItem("deletedIds") || "[]"
    );
}

function saveAddedProducts(products) {
    localStorage.setItem(
        "addedProducts",
        JSON.stringify(products)
    );
}

function saveDeletedIds(ids) {
    localStorage.setItem(
        "deletedIds",
        JSON.stringify(ids)
    );
}

// ========================================
// COMBINE API AND LOCAL PRODUCTS
// ========================================

function combineProducts(apiProducts, search = "") {
    const deletedIds = getDeletedIds();
    const query = search.toLowerCase();

    const addedProducts = getAddedProducts().filter(product =>
        product.title.toLowerCase().includes(query)
    );

    const visibleProducts = apiProducts.filter(product =>
        !deletedIds.includes(product.id)
    );

    return [...addedProducts, ...visibleProducts];
}

// ========================================
// DISPLAY PRODUCT CARDS
// ========================================

function displayProducts(products) {
    const productList = document.getElementById("productList");

    productList.replaceChildren();

    if (products.length === 0) {
        showMessage("No products found.", "error");
        return;
    }

    showMessage(`${products.length} product(s) found.`, "success");

    products.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";

        if (product.thumbnail) {
            const image = document.createElement("img");
            image.src = product.thumbnail;
            image.alt = product.title;
            image.loading = "lazy";
            card.appendChild(image);
        }

        const title = document.createElement("h3");
        title.textContent = product.title;
        card.appendChild(title);

        const id = document.createElement("p");
        id.textContent = `Product ID: ${product.id}`;
        card.appendChild(id);

        const price = document.createElement("p");
        price.className = "price";
        price.textContent = `$${Number(product.price).toFixed(2)}`;
        card.appendChild(price);

        const category = document.createElement("p");
        category.textContent = `Category: ${product.category}`;
        card.appendChild(category);

        const stock = document.createElement("p");
        stock.textContent = `Stock: ${product.stock ?? 0}`;
        card.appendChild(stock);

        const description = document.createElement("p");
        description.textContent = product.description || "";
        card.appendChild(description);

        productList.appendChild(card);
    });
}

// ========================================
// GET ALL PRODUCTS
// ========================================

async function loadProducts() {
    try {
        showMessage("Loading products...");

        const data = await apiRequest(`${API_URL}?limit=0`);

        const products = combineProducts(data.products);

        displayProducts(products);
    } catch (error) {
        showMessage(error.message, "error");
    }
}

if (currentPage === "products") {
    loadProducts();
}

// ========================================
// ADD PRODUCT - POST
// ========================================

const addForm = document.getElementById("addForm");

if (addForm) {
    addForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const button = addForm.querySelector("button");
        button.disabled = true;

        const product = {
            title: document.getElementById("title").value.trim(),
            price: Number(document.getElementById("price").value),
            category: document.getElementById("category").value.trim(),
            description: document.getElementById("description").value.trim(),
            stock: Number(document.getElementById("stock").value)
        };

        try {
            if (!product.title || !product.category || !product.description) {
                throw new Error("Please fill in all product details.");
            }

            showMessage("Adding product...");

            const data = await apiRequest(`${API_URL}/add`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(product)
            });

            const addedProducts = getAddedProducts();

            // Use a unique local ID because DummyJSON may
            // return the same ID for multiple POST requests.
            const localId = Math.max(
                1000000,
                ...addedProducts.map(item => item.id),
                ...getDeletedIds()
            ) + 1;

            const newProduct = {
                ...data,
                id: localId
            };

            addedProducts.push(newProduct);
            saveAddedProducts(addedProducts);

            showMessage(
                `Product added successfully! Product ID: ${localId}`,
                "success"
            );

            addForm.reset();

        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
}

// ========================================
// DELETE PRODUCT - DELETE
// ========================================

const deleteForm = document.getElementById("deleteForm");

if (deleteForm) {
    deleteForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const id = Number(
            document.getElementById("productId").value
        );

        const button = deleteForm.querySelector("button");
        button.disabled = true;

        try {
            const deletedIds = getDeletedIds();
            const addedProducts = getAddedProducts();

            if (deletedIds.includes(id)) {
                throw new Error("This product is already deleted.");
            }

            showMessage("Deleting product...");

            const localProduct = addedProducts.find(
                product => product.id === id
            );

            if (localProduct) {
                // Locally added products do not exist
                // on the DummyJSON server.
                const remaining = addedProducts.filter(
                    product => product.id !== id
                );

                saveAddedProducts(remaining);
                saveDeletedIds([...deletedIds, id]);

                showMessage(
                    "Local product deleted successfully!",
                    "success"
                );

            } else {
                // Delete an original API product.
                const data = await apiRequest(`${API_URL}/${id}`, {
                    method: "DELETE"
                });

                if (!data.isDeleted) {
                    throw new Error("Product could not be deleted.");
                }

                saveDeletedIds([...deletedIds, id]);

                showMessage(
                    `Product "${data.title}" deleted successfully!`,
                    "success"
                );
            }

            deleteForm.reset();

        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
}

// ========================================
// SEARCH PRODUCT - GET
// ========================================

const searchForm = document.getElementById("searchForm");

if (searchForm) {
    searchForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const query = document
            .getElementById("searchInput")
            .value.trim();

        const productList = document.getElementById("productList");
        const button = searchForm.querySelector("button");

        productList.replaceChildren();
        button.disabled = true;

        try {
            if (!query) {
                throw new Error("Enter a product name.");
            }

            showMessage("Searching products...");

            const data = await apiRequest(
                `${API_URL}/search?q=${encodeURIComponent(query)}&limit=0`
            );

            const products = combineProducts(data.products, query);

            displayProducts(products);

        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
}