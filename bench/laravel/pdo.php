<?php

require __DIR__.'/harness.php';

[, $mode, $path] = $argv;

$db = new PDO("sqlite:$path", options: [PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_OBJ]);
$db->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA cache_size = -16000');

$find = $db->prepare('SELECT * FROM books WHERE id = ?');
$page = $db->prepare('SELECT * FROM books WHERE in_print = 1 AND price BETWEEN ? AND ? ORDER BY title LIMIT 25 OFFSET ?');
$count = $db->prepare('SELECT count(*) FROM books WHERE in_print = 1 AND price BETWEEN ? AND ?');
$eager = $db->prepare('
    SELECT books.*, authors.name AS author_name, authors.country AS author_country,
        authors.created_at AS author_created_at, authors.updated_at AS author_updated_at
    FROM (SELECT * FROM books WHERE id > ? ORDER BY id LIMIT 25) AS books
    JOIN authors ON authors.id = books.author_id ORDER BY books.id
');
$read = $db->prepare('SELECT * FROM books WHERE id > ? ORDER BY id LIMIT 1000');
$update = $db->prepare('UPDATE books SET price = ?, updated_at = ? WHERE id = ?');
$insert = $db->prepare('
    INSERT INTO books (title, author_id, price, in_print, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
');
$size = 20;
$insertMany = $db->prepare('
    INSERT INTO books (title, author_id, price, in_print, published, created_at, updated_at)
    VALUES '.implode(', ', array_fill(0, $size, '(?, ?, ?, ?, ?, ?, ?)')));

function run(PDOStatement $statement, int|float|string ...$values): PDOStatement
{
    foreach ($values as $i => $value) {
        $statement->bindValue($i + 1, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $statement->execute();

    return $statement;
}

$create = function (array $book) use ($db, $insert) {
    $now = gmdate('Y-m-d H:i:s');
    run($insert, $book['title'], $book['author_id'], $book['price'], (int) $book['in_print'], $book['published'], $now, $now);

    return (int) $db->lastInsertId();
};

$operations = [
    'find' => fn (int $id) => run($find, $id)->fetchAll()[0],
    'page' => fn (int $low, int $high, int $offset) => run($page, $low, $high, $offset)->fetchAll(),
    'count' => fn (int $low, int $high) => run($count, $low, $high)->fetchAll(PDO::FETCH_COLUMN)[0],
    'eager' => fn (int $after) => run($eager, $after)->fetchAll(),
    'read' => fn (int $after) => run($read, $after)->fetchAll(),
    'update' => fn (int $id, float $price) => run($update, $price, gmdate('Y-m-d H:i:s'), $id)->rowCount(),
    'insert' => $create,
    'insert_many' => function (array $books) use ($db, $insertMany, $size) {
        $db->beginTransaction();
        foreach (array_chunk($books, $size) as $chunk) {
            $now = gmdate('Y-m-d H:i:s');
            $values = [];
            foreach ($chunk as $book) {
                array_push($values, $book['title'], $book['author_id'], $book['price'], (int) $book['in_print'], $book['published'], $now, $now);
            }
            run($insertMany, ...$values);
        }
        $id = (int) $db->lastInsertId();
        $db->commit();

        return $id;
    },
];

if ($mode === 'bench') {
    bench($operations, array_slice($argv, 3), sprintf(
        'PHP %s, PDO, SQLite %s',
        PHP_VERSION,
        $db->getAttribute(PDO::ATTR_SERVER_VERSION),
    ));
} else {
    transcript(
        $operations,
        book: fn (object $book) => [
            $book->id, $book->title, $book->author_id, (int) round($book->price * 100), $book->in_print,
            $book->published, stamp($book->created_at), stamp($book->updated_at),
        ],
        author: fn (object $book) => [
            $book->author_id, $book->author_name, $book->author_country,
            $book->author_created_at, $book->author_updated_at,
        ],
    );
}
