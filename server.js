const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

//Test route to fetch all books from your database

app.get("/api/books", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM books");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function validateBookInput({ title, author, isbn, total_copies }) {
  if (
    !title ||
    !String(title).trim() ||
    !author ||
    !String(author).trim() ||
    !isbn ||
    !String(isbn).trim()
  ) {
    return "Title,author,and ISBN are required.";
  }

  const copies = Number(total_copies);
  if (!Number.isInteger(copies) || copies <= 0) {
    return "total_copies must be a whole number greater than 0.";
  }
  return null;
}

// POST /api/books - Add a new book with validation
app.post("/api/books", async (req, res) => {
  const { title, author, isbn, total_copies } = req.body;
  const validationError = validateBookInput({
    title,
    author,
    isbn,
    total_copies,
  });

  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  const cleanTitle = String(title).trim();
  const cleanAuthor = String(author).trim();
  const cleanIsbn = String(isbn).trim();
  const copies = Number(total_copies);
  try {
    const [result] = await db.query(
      "INSERT INTO books (title, author, isbn, total_copies, available_copies) VALUES (?,?,?,?,?)",
      [cleanTitle, cleanAuthor, cleanIsbn, copies, copies],
    );

    res.status(201).json({
      message: "Book added successfully!",
      bookId: result.insertId,
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "A book with this ISBN already exists." });
    }
    res.status(500).json({ error: err.message });
  }
});

// POST //api/transactions - Iusse a book to user

app.post("/api/transactions", async (req, res) => {
  const { user_id, book_id, due_date } = req.body;
  const userId = Number(user_id);
  const bookId = Number(book_id);
  const cleanDueDate = due_date ? String(due_date).trim() : "";

  if (
    !Number.isInteger(userId) ||
    userId <= 0 ||
    !Number.isInteger(bookId) ||
    bookId <= 0 ||
    !cleanDueDate
  ) {
    return res.status(400).json({
      error: "Valid user_id, book, and due_date are required.",
    });
  }
  try {
    // Step A: Check if the book has available copies
    const [books] = await db.query(
      "SELECT available_copies FROM books WHERE book_id = ?",
      [bookId],
    );

    if (books.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    if (books[0].available_copies <= 0) {
      return res
        .status(400)
        .json({ error: "Sorry, no copies currently available for this book!" });
    }

    // Step A2: Check if the user exists
    const [users] = await db.query(
      "SELECT user_id FROM users WHERE user_id = ?",
      [userId],
    );

    if (users.length === 0) {
      return res.status(404).json({ error: "Member not found" });
    }

    // Step B: Insert the borrowing record into the transactions table
    const [result] = await db.query(
      "INSERT INTO transactions (user_id, book_id, due_date, status) VALUES (?, ?, ?, ?)",
      [userId, bookId, cleanDueDate, "issued"],
    );

    // Step C: Decrease available copies by 1 in the books table
    await db.query(
      "UPDATE books SET available_copies = available_copies - 1 WHERE book_id = ?",
      [bookId],
    );

    res.status(201).json({
      message: "Book issued successfully!",
      transactionId: result.insertId,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/transactions/:id/return", async (req, res) => {
  const transactionId = req.params.id;

  try {
    //1. Find the transactions and check its current status
    const [txns] = await db.query(
      "SELECT book_id, status FROM transactions WHERE transaction_id =?",
      [transactionId],
    );

    if (txns.length === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    if (txns[0].status === "returned") {
      return res.status(400).json({ error: "Book has already been returned" });
    }

    const bookId = txns[0].book_id;

    // 2. Mark transaction as returned with today's date (CURDATE())
    await db.query(
      "UPDATE transactions SET status = 'returned', return_date = CURDATE() WHERE transaction_id = ?",
      [transactionId],
    );

    //3. Increase available copies back by 1
    await db.query(
      "UPDATE books SET available_copies = available_copies + 1 WHERE book_id =?",
      [bookId],
    );
    res.json({ message: "Book returned successfully!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET //api/transactions - Fetch all transaction with member

app.get("/api/transactions", async (req, res) => {
  try {
    const [rows] = await db.query(
      `
      SELECT 
      t.transaction_id,
      u.name AS member_name,
      b.title AS book_title,
      t.issue_date,
      t.due_date,
      t.return_date,
      t.status
      FROM transactions t
      JOIN users u ON t.user_id = u.user_id
      JOIN books b ON t.book_id = b.book_id
      ORDER BY t.transaction_id DESC
      `,
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/books/:id - Fetch a single book by ID
app.get("/api/books/:id", async (req, res) => {
  const bookId = req.params.id;

  try {
    const [rows] = await db.query("SELECT * FROM books WHERE book_id = ?", [
      bookId,
    ]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    res.json(rows[0]); // used rows[0] rows is the carton ([ egg1 ]). rows[0] is the egg itself (egg1).
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT //api/books/:id - Update a book's details and total copies
app.put("/api/books/:id", async (req, res) => {
  const bookId = req.params.id;
  const { title, author, isbn, total_copies } = req.body;
  const validationError = validateBookInput({
    title,
    author,
    isbn,
    total_copies,
  });

  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  const cleanTitle = String(title).trim();
  const cleanAuthor = String(author).trim();
  const cleanIsbn = String(isbn).trim();
  const copies = Number(total_copies);

  try {
    const [existing] = await db.query(
      "SELECT total_copies, available_copies FROM books WHERE book_id= ?",
      [bookId],
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    //Adjust avaiable_copies by the change in total_copies (clamped at 0)
    const diff = copies - existing[0].total_copies;
    const nextAvailable = Math.max(0, existing[0].available_copies + diff);

    await db.query(
      `UPDATE books 
      SET title=? , author = ?, isbn = ?, total_copies = ?, available_copies = ? 
    WHERE book_id = ?`,
      [cleanTitle, cleanAuthor, cleanIsbn, copies, nextAvailable, bookId],
    );

    res.json({ message: "Book updated successfully!" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "A book with this ISBN already exists." });
    }
    res.status(500).json({ error: err.message });
  }
});

//DELETE /api/books/:id - Delete a book by ID
app.delete("/api/books/:id", async (req, res) => {
  const bookId = req.params.id;

  try {
    const [result] = await db.query("DELETE FROM books WHERE book_id = ?", [
      bookId,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    res.json({ message: "Book deleted successfully!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
