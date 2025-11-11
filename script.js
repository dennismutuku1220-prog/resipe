// API Base URL (TheMealDB - Free API, no key required)
const API_BASE = 'https://www.themealdb.com/api/json/v1/1';

// DOM Elements
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const categoryButtons = document.getElementById('categoryButtons');
const recipesGrid = document.getElementById('recipesGrid');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');
const emptyState = document.getElementById('emptyState');
const recipeModal = document.getElementById('recipeModal');
const closeModal = document.getElementById('closeModal');
const recipeDetails = document.getElementById('recipeDetails');

let currentCategory = 'all';

// Initialize - Load random recipes on page load
document.addEventListener('DOMContentLoaded', () => {
    loadRandomRecipes();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });

    categoryButtons.addEventListener('click', (e) => {
        if (e.target.classList.contains('category-btn')) {
            // Update active button
            document.querySelectorAll('.category-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            e.target.classList.add('active');
            
            currentCategory = e.target.dataset.category;
            
            if (currentCategory === 'all') {
                loadRandomRecipes();
            } else {
                searchByCategory(currentCategory);
            }
        }
    });

    closeModal.addEventListener('click', () => {
        recipeModal.style.display = 'none';
    });

    window.addEventListener('click', (e) => {
        if (e.target === recipeModal) {
            recipeModal.style.display = 'none';
        }
    });
}

// Search Handler
async function handleSearch() {
    const query = searchInput.value.trim();
    if (!query) {
        showError('Please enter a search term');
        return;
    }

    hideError();
    showLoading();
    
    try {
        const recipes = await searchRecipes(query);
        if (recipes && recipes.length > 0) {
            displayRecipes(recipes);
        } else {
            showEmptyState();
        }
    } catch (error) {
        showError('Failed to search recipes. Please try again.');
        console.error('Search error:', error);
    } finally {
        hideLoading();
    }
}

// API Functions
async function searchRecipes(query) {
    try {
        const response = await fetch(`${API_BASE}/search.php?s=${encodeURIComponent(query)}`);
        const data = await response.json();
        return data.meals || [];
    } catch (error) {
        console.error('Search API error:', error);
        throw error;
    }
}

async function searchByCategory(category) {
    showLoading();
    hideError();
    
    try {
        const response = await fetch(`${API_BASE}/filter.php?c=${encodeURIComponent(category)}`);
        const data = await response.json();
        
        if (data.meals && data.meals.length > 0) {
            // Fetch full details for each recipe
            const recipePromises = data.meals.slice(0, 12).map(meal => 
                getRecipeById(meal.idMeal)
            );
            const recipes = await Promise.all(recipePromises);
            displayRecipes(recipes.filter(r => r !== null));
        } else {
            showEmptyState();
        }
    } catch (error) {
        showError('Failed to load recipes. Please try again.');
        console.error('Category search error:', error);
    } finally {
        hideLoading();
    }
}

async function getRecipeById(id) {
    try {
        const response = await fetch(`${API_BASE}/lookup.php?i=${id}`);
        const data = await response.json();
        return data.meals ? data.meals[0] : null;
    } catch (error) {
        console.error('Recipe lookup error:', error);
        return null;
    }
}

async function loadRandomRecipes() {
    showLoading();
    hideError();
    
    try {
        const recipePromises = [];
        for (let i = 0; i < 12; i++) {
            recipePromises.push(fetchRandomRecipe());
        }
        
        const recipes = await Promise.all(recipePromises);
        const validRecipes = recipes.filter(r => r !== null);
        
        if (validRecipes.length > 0) {
            displayRecipes(validRecipes);
        } else {
            showEmptyState();
        }
    } catch (error) {
        showError('Failed to load recipes. Please try again.');
        console.error('Random recipe error:', error);
    } finally {
        hideLoading();
    }
}

async function fetchRandomRecipe() {
    try {
        const response = await fetch(`${API_BASE}/random.php`);
        const data = await response.json();
        return data.meals ? data.meals[0] : null;
    } catch (error) {
        console.error('Random recipe error:', error);
        return null;
    }
}

// Display Functions
function displayRecipes(recipes) {
    hideEmptyState();
    recipesGrid.innerHTML = '';
    
    recipes.forEach(recipe => {
        const recipeCard = createRecipeCard(recipe);
        recipesGrid.appendChild(recipeCard);
    });
}

function createRecipeCard(recipe) {
    const card = document.createElement('div');
    card.className = 'recipe-card';
    card.addEventListener('click', () => showRecipeDetails(recipe));
    
    card.innerHTML = `
        <img 
            src="${recipe.strMealThumb || 'https://via.placeholder.com/300x250?text=Recipe'}" 
            alt="${recipe.strMeal}"
            class="recipe-image"
            onerror="this.src='https://via.placeholder.com/300x250?text=Recipe'"
        >
        <div class="recipe-info">
            <h3 class="recipe-title">${recipe.strMeal}</h3>
            ${recipe.strCategory ? `<span class="recipe-category">${recipe.strCategory}</span>` : ''}
            ${recipe.strArea ? `
                <div class="recipe-area">
                    <span>📍</span>
                    <span>${recipe.strArea}</span>
                </div>
            ` : ''}
            <button class="view-recipe-btn">View Recipe</button>
        </div>
    `;
    
    return card;
}

async function showRecipeDetails(recipe) {
    // If we only have basic info, fetch full details
    let fullRecipe = recipe;
    if (!recipe.strInstructions) {
        fullRecipe = await getRecipeById(recipe.idMeal);
        if (!fullRecipe) {
            showError('Failed to load recipe details.');
            return;
        }
    }
    
    recipeModal.style.display = 'block';
    recipeDetails.innerHTML = generateRecipeDetailsHTML(fullRecipe);
    
    // Scroll to top of modal
    recipeModal.scrollTop = 0;
}

function generateRecipeDetailsHTML(recipe) {
    const ingredients = [];
    const measures = [];
    
    // Extract ingredients and measures
    for (let i = 1; i <= 20; i++) {
        const ingredient = recipe[`strIngredient${i}`];
        const measure = recipe[`strMeasure${i}`];
        
        if (ingredient && ingredient.trim()) {
            ingredients.push(ingredient.trim());
            measures.push(measure ? measure.trim() : '');
        }
    }
    
    // Format instructions (split by numbered steps or newlines)
    const instructions = formatInstructions(recipe.strInstructions);
    
    return `
        <div class="recipe-detail-header">
            <img 
                src="${recipe.strMealThumb || 'https://via.placeholder.com/800x400?text=Recipe'}" 
                alt="${recipe.strMeal}"
                class="recipe-detail-image"
                onerror="this.src='https://via.placeholder.com/800x400?text=Recipe'"
            >
        </div>
        <div style="padding: 2rem;">
            <h2 class="recipe-detail-title">${recipe.strMeal}</h2>
            
            <div class="recipe-meta">
                ${recipe.strCategory ? `
                    <div class="meta-item">
                        <span>📁</span>
                        <span>${recipe.strCategory}</span>
                    </div>
                ` : ''}
                ${recipe.strArea ? `
                    <div class="meta-item">
                        <span>📍</span>
                        <span>${recipe.strArea}</span>
                    </div>
                ` : ''}
                ${recipe.strTags ? `
                    <div class="meta-item">
                        <span>🏷️</span>
                        <span>${recipe.strTags.split(',').slice(0, 3).join(', ')}</span>
                    </div>
                ` : ''}
            </div>
            
            ${ingredients.length > 0 ? `
                <div class="recipe-section">
                    <h3>🥘 Ingredients</h3>
                    <ul class="ingredients-list">
                        ${ingredients.map((ing, index) => `
                            <li>
                                <strong>${ing}</strong>
                                ${measures[index] ? ` - ${measures[index]}` : ''}
                            </li>
                        `).join('')}
                    </ul>
                </div>
            ` : ''}
            
            ${instructions ? `
                <div class="recipe-section">
                    <h3>👨‍🍳 Instructions</h3>
                    <ol class="instructions-list">
                        ${instructions.map(step => `
                            <li>${step}</li>
                        `).join('')}
                    </ol>
                </div>
            ` : ''}
            
            ${recipe.strYoutube ? `
                <div class="recipe-section">
                    <h3>📺 Watch Video</h3>
                    <p>
                        <a href="${recipe.strYoutube}" target="_blank" 
                           style="color: var(--primary-color); text-decoration: none; font-weight: 600;">
                            Watch tutorial on YouTube →
                        </a>
                    </p>
                </div>
            ` : ''}
            
            ${recipe.strSource ? `
                <div class="recipe-section">
                    <p>
                        <a href="${recipe.strSource}" target="_blank" 
                           style="color: var(--primary-color); text-decoration: none;">
                            View original source →
                        </a>
                    </p>
                </div>
            ` : ''}
        </div>
    `;
}

function formatInstructions(instructions) {
    if (!instructions) return [];
    
    // Split by numbered steps (1., 2., etc.) or newlines
    const steps = instructions
        .split(/\d+\.|\n/)
        .map(step => step.trim())
        .filter(step => step.length > 0);
    
    return steps.length > 0 ? steps : [instructions];
}

// UI Helper Functions
function showLoading() {
    loading.style.display = 'block';
    recipesGrid.style.display = 'none';
    emptyState.style.display = 'none';
}

function hideLoading() {
    loading.style.display = 'none';
    recipesGrid.style.display = 'grid';
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    recipesGrid.style.display = 'none';
    emptyState.style.display = 'none';
}

function hideError() {
    errorMessage.style.display = 'none';
    recipesGrid.style.display = 'grid';
}

function showEmptyState() {
    emptyState.style.display = 'block';
    recipesGrid.style.display = 'none';
    loading.style.display = 'none';
}

function hideEmptyState() {
    emptyState.style.display = 'none';
    recipesGrid.style.display = 'grid';
}

