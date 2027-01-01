<?php

require __DIR__.'/vendor/autoload.php';
require __DIR__.'/harness.php';

use Composer\InstalledVersions;
use Illuminate\Database\Capsule\Manager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Author extends Model
{
}

class Book extends Model
{
    protected $fillable = ['title', 'author_id', 'price', 'in_print', 'published'];

    protected $casts = ['price' => 'float', 'in_print' => 'boolean'];

    public function author(): BelongsTo
    {
        return $this->belongsTo(Author::class);
    }
}

[, $mode, $path] = $argv;

$capsule = new Manager;
$capsule->addConnection([
    'driver' => 'sqlite',
    'database' => $path,
    'foreign_key_constraints' => true,
    'journal_mode' => 'WAL',
    'synchronous' => 'NORMAL',
    'pragmas' => ['cache_size' => -16000],
]);
$capsule->bootEloquent();
$db = $capsule->getConnection();
$size = 20;

$filtered = fn (int $low, int $high) => Book::where('in_print', true)->whereBetween('price', [$low, $high]);

$operations = [
    'find' => fn (int $id) => Book::find($id),
    'page' => fn (int $low, int $high, int $offset) => $filtered($low, $high)->orderBy('title')->offset($offset)->limit(25)->get(),
    'count' => fn (int $low, int $high) => $filtered($low, $high)->count(),
    'eager' => fn (int $after) => Book::with('author')->where('id', '>', $after)->orderBy('id')->limit(25)->get(),
    'read' => fn (int $after) => Book::where('id', '>', $after)->orderBy('id')->limit(1000)->get(),
    'update' => fn (int $id, float $price) => Book::whereKey($id)->update(['price' => $price]),
    'insert' => fn (array $book) => Book::create($book)->id,
    'insert_many' => fn (array $books) => $db->transaction(function () use ($books, $db, $size) {
        foreach (array_chunk($books, $size) as $chunk) {
            Book::fillAndInsert($chunk);
        }

        return (int) $db->getPdo()->lastInsertId();
    }),
];

if ($mode === 'bench') {
    bench($operations, array_slice($argv, 3), sprintf(
        'PHP %s, illuminate/database %s, SQLite %s',
        PHP_VERSION,
        InstalledVersions::getPrettyVersion('illuminate/database'),
        $db->getServerVersion(),
    ));
} else {
    transcript(
        $operations,
        book: fn (Book $book) => [
            $book->id, $book->title, $book->author_id, (int) round($book->price * 100), (int) $book->in_print,
            $book->published, stamp((string) $book->created_at), stamp((string) $book->updated_at),
        ],
        author: fn (Book $book) => [
            $book->author->id, $book->author->name, $book->author->country,
            (string) $book->author->created_at, (string) $book->author->updated_at,
        ],
    );
}
