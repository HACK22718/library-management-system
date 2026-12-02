const API_BASE = "http://localhost:5000";

const booksTableBody = document.getElementById("books-table-body");
const statusMessage = document.getElementById("status-message");

async function fetchBooks() {
  try {
    const response = await fetch(`${API_BASE}/api/books`);

    if (!response.ok) {
      throw new Error(`Failed to fetch books (Status ${response.status})`);
    }

    const books = await response.json();
    renderBooks(books);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

function renderBooks(books) {
  currentBooks = books;

  booksTableBody.innerHTML = "";

  if (books.length === 0) {
    booksTableBody.innerHTML = `<tr><td colspan = "7"> No books found in the Library.</td></tr>`;
    return;
  }

  for (const book of books) {
    const row = document.createElement("tr");
    row.innerHTML = `
  <td>${book.book_id}</td>
  <td>${book.title}</td>
  <td>${book.author}</td>
  <td>${book.isbn}</td>
  <td>${book.available_copies}</td>
  <td>${book.total_copies}</td>
  <td>
  <button type="button" class="edit-btn" data-id="${book.book_id}">Edit</button>
  <button type="button" class="delete-btn" data-id="${book.book_id}">Delete</button>
</td>
  `;
    booksTableBody.appendChild(row);
  }
}

async function fetchTransactions() {
  try {
    const response = await fetch(`${API_BASE}/api/transactions`);
    if (!response.ok) {
      throw new Error(
        `Failed to load transactions (Status ${response.status})`,
      );
    }
    const transactions = await response.json();
    renderTransactions(transactions);
  } catch (err) {
    statusMessage.textContent = err.message;
  }
}

function renderTransactions(transactions) {
  const tbody = document.getElementById("transactions-table-body");
  tbody.innerHTML = "";

  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"> No transactions found yet.</td></tr>`;
    return;
  }

  transactions.forEach((txn) => {
    const row = document.createElement("tr");

    const issueDate = txn.issue_date
      ? new Date(txn.issue_date).toLocaleDateString()
      : "-";
    const dueDate = txn.due_date
      ? new Date(txn.due_date).toLocaleDateString()
      : "-";
    const returnDate = txn.return_date
      ? new Date(txn.return_date).toLocaleDateString()
      : "-";

    const actionHTML =
      txn.status === "issued"
        ? `<button type="button" class="return-btn" data-id = "${txn.transaction_id}">Return</button>`
        : "Returned";

    row.innerHTML = `
      <td>${txn.transaction_id}</td>
      <td>${txn.member_name}</td>
      <td>${txn.book_title}</td>
      <td>${issueDate}</td>
      <td>${dueDate}</td>
      <td>${returnDate}</td>
      <td>${txn.status}</td>
      <td>${actionHTML}</td>
      `;
    tbody.appendChild(row);
  });
}

const transactionsTableBody = document.getElementById(
  "transactions-table-body",
);

if (transactionsTableBody) {
  transactionsTableBody.addEventListener("click", async (event) => {
    const returnBtn = event.target.closest(".return-btn");

    if (!returnBtn) return;

    const txnId = returnBtn.dataset.id;

    try {
      const response = await fetch(
        `${API_BASE}/api/transactions/${txnId}/return
      `,
        {
          method: "PUT",
        },
      );

      const data = await response.json();

      if (response.ok) {
        statusMessage.textContent =
          data.message || "Book returned successfully!";
        fetchBooks();
        fetchTransactions();
      } else {
        statusMessage.textContent = data.error || "Could not return book.";
        if (response.status === 404) {
          fetchTransactions();
        }
      }
    } catch (err) {
      statusMessage.textContent =
        "Unable to reach the server. Please try again.";
    }
  });
}

booksTableBody.addEventListener("click", async (event) => {
  const editBtn = event.target.closest(".edit-btn");
  if (editBtn) {
    const bookId = Number(editBtn.dataset.id);
    const bookToEdit = currentBooks.find((b) => b.book_id === bookId);
    if (!bookToEdit) return;

    editingBookId = bookToEdit.book_id;
    titleInput.value = bookToEdit.title;
    authorInput.value = bookToEdit.author;
    isbnInput.value = bookToEdit.isbn;
    copiesInput.value = bookToEdit.total_copies;

    submitBookBtn.textContent = "Update Book";
    cancelEditBtn.hidden = false;
    return;
  }

  const deleteBtn = event.target.closest(".delete-btn");
  if (!deleteBtn) return;

  const bookId = deleteBtn.dataset.id;

  try {
    const response = await fetch(`${API_BASE}/api/books/${bookId}`, {
      method: "DELETE",
    });

    const data = await response.json();

    if (response.ok) {
      statusMessage.textContent = data.message || "Book deleted successfully.";
      fetchBooks();
    } else {
      statusMessage.textContent = data.error || "Could not delete book.";
      if (response.status === 404) {
        fetchBooks();
      }
    }
  } catch (err) {
    statusMessage.textContent = "Unable to reach the server. Please try again.";
  }
});

const addBookform = document.getElementById("add-book-form");
const titleInput = document.getElementById("book-title");
const authorInput = document.getElementById("book-author");
const isbnInput = document.getElementById("book-isbn");
const copiesInput = document.getElementById("book-copies");
const submitBookBtn = document.getElementById("submit-book-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

let editingBookId = null;

let currentBooks = [];

function resetBookFormMode() {
  editingBookId = null;
  addBookform.reset();
  submitBookBtn.textContent = "Add Book";
  cancelEditBtn.hidden = true;
}

if (cancelEditBtn) {
  cancelEditBtn.addEventListener("click", () => {
    resetBookFormMode();
    statusMessage.textContent = "";
  });
}

if (addBookform) {
  addBookform.addEventListener("submit", async (event) => {
    event.preventDefault();

    const payload = {
      title: titleInput.value.trim(),
      author: authorInput.value.trim(),
      isbn: isbnInput.value.trim(),
      total_copies: Number(copiesInput.value),
    };

    //1. Decide between Edit (PUT) and Create (POST)
    const isEditing = editingBookId !== null;
    const url = isEditing
      ? `${API_BASE}/api/books/${editingBookId}`
      : `${API_BASE}/api/books`;
    const method = isEditing ? "PUT" : "POST";

    if (submitBookBtn) submitBookBtn.disabled = true;

    try {
      // 2. Send url and method instead of hardcoding POST /api/books

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      // 3. Check 201 for new books or 200 for updates
      if (!isEditing && response.status === 201) {
        statusMessage.textContent = "Book added successfully!";
        resetBookFormMode();
        fetchBooks();
      } else if (isEditing && response.status === 200) {
        statusMessage.textContent =
          data.message || "Book updated successfully!";
        resetBookFormMode();
        fetchBooks();
      } else if (response.status === 400 || response.status === 409) {
        statusMessage.textContent = data.error || "Could not add book.";
      } else {
        statusMessage.textContent = `Unexpected response (Status ${response.status}).`;
      }
    } catch (err) {
      statusMessage.textContent =
        "Unable to reach the server. Please try again.";
    } finally {
      if (submitBookBtn) submitBookBtn.disabled = false;
    }
  });
}

const issueBookForm = document.getElementById("issue-book-form");
const issueUserIdInput = document.getElementById("issue-user-id");
const issueBookIdInput = document.getElementById("issue-book-id");
const issueDueDateInput = document.getElementById("issue-due-date");

if (issueBookForm) {
  const issueSubmitBtn = issueBookForm.querySelector(`button[type="submit"]`);
  issueBookForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const payload = {
      user_id: Number(issueUserIdInput.value),
      book_id: Number(issueBookIdInput.value),
      due_date: issueDueDateInput.value.trim(),
    };

    if (issueSubmitBtn) issueSubmitBtn.disabled = true;
    try {
      const response = await fetch(`${API_BASE}/api/transactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.status === 201) {
        statusMessage.textContent = data.message || "Book issued successfully";
        issueBookForm.reset();
        fetchBooks();
        fetchTransactions();
      } else if (response.status === 400 || response.status === 404) {
        statusMessage.textContent = data.error || "Could not issue book";
      } else {
        statusMessage.textContent = `Unexpected response (Status ${response.status}).`;
      }
    } catch (err) {
      statusMessage.textContent =
        "Unable to reach the server. Please try again.";
    } finally {
      if (issueSubmitBtn) issueSubmitBtn.disabled = false;
    }
  });
}
fetchBooks();
fetchTransactions();
