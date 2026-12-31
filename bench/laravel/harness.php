<?php

/** The parameter sequence every contender shares. */
final class Rng
{
    private int $state = 1;

    public function next(): int
    {
        return $this->state = $this->state * 48271 % 2147483647;
    }
}

function newBook(int $a, int $b): array
{
    return [
        'title' => "New book $a",
        'author_id' => 1 + $a % 1000,
        'price' => (500 + $b % 9500) / 100,
        'in_print' => $b % 2 === 0,
        'published' => '2024-01-15',
    ];
}

function arguments(string $workload, int $a, int $b): array
{
    $low = 5 + $a % 40;

    return match ($workload) {
        'find' => [1 + $a % 20000],
        'page' => [$low, $low + 40, $b % 40 * 25],
        'count' => [$low, $low + 40],
        'eager' => [$a % 19975],
        'read' => [$a % 19000],
        'update' => [1 + $a % 20000, (500 + $b % 9500) / 100],
        'insert' => [newBook($a, $b)],
        'insert_many' => [array_map(fn ($i) => newBook($a + $i, $b + $i), range(0, 999))],
    };
}

/** Times each "workload:warmup:ops" step and prints one JSON line for it. */
function bench(array $operations, array $plan, string $about): void
{
    echo json_encode(['about' => $about], JSON_UNESCAPED_SLASHES), "\n";

    foreach ($plan as $step) {
        [$workload, $warmup, $ops] = explode(':', $step);
        $operation = $operations[$workload];
        $rng = new Rng;
        $sum = 0;
        $ns = [];

        for ($i = -$warmup; $i < $ops; $i++) {
            $arguments = arguments($workload, $rng->next(), $rng->next());

            $start = hrtime(true);
            $result = $operation(...$arguments);
            $sum += match (true) {
                is_int($result) => $result,
                is_countable($result) => count($result) + $result[count($result) - 1]->id,
                default => $result->id,
            };
            unset($result);
            $end = hrtime(true);

            if ($i >= 0) {
                $ns[] = $end - $start;
            }
        }

        echo json_encode(['workload' => $workload, 'sum' => $sum, 'ns' => $ns]), "\n";
    }
}

/** Prints the results of a fixed list of operations, for comparison with the other contenders. */
function transcript(array $operations, callable $book, callable $author): void
{
    $rng = new Rng;
    for ($i = 0; $i < 5; $i++) {
        $a = $rng->next();
        $b = $rng->next();
        $run = fn (string $workload) => $operations[$workload](...arguments($workload, $a, $b));

        line('find', ...$book($run('find')));
        foreach ($run('page') as $row) {
            line('page', ...$book($row));
        }
        line('count', $run('count'));
        foreach ($run('eager') as $row) {
            line('eager', ...$book($row), ...$author($row));
        }
        line('update', $run('update'));
        line('updated', ...$book($run('find')));
        $id = $run('insert');
        line('insert', $id);
        line('inserted', ...$book($operations['find']($id)));
    }
    foreach ($run('read') as $row) {
        line('read', ...$book($row));
    }
    $id = $run('insert_many');
    line('insert_many', $id);
    line('inserted', ...$book($operations['find']($id)));
    line('count', $run('count'));
}

function line(string|int ...$cells): void
{
    echo implode('|', $cells), "\n";
}

/** Rows written by this run carry the current time, so they all print as "now". */
function stamp(string $timestamp): string
{
    return strlen($timestamp) === 19 && $timestamp > '2026' ? 'now' : $timestamp;
}
