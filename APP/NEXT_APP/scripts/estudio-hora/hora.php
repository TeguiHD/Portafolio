<?php
$z = new DateTimeZone('America/Santiago');
$u = fn(DateTimeInterface $d) => gmdate('Y-m-d\TH:i\Z', $d->getTimestamp());
$d = new DateTimeImmutable('2027-04-03 23:30', $z);
echo json_encode(['quien' => 'PHP', 'repetida' => $u($d), 'inexistente' => $u(new DateTimeImmutable('2027-09-05 00:30', $z)), 'hora' => $u($d->modify('+1 hour')), 'horaInterval' => $u($d->add(new DateInterval('PT1H'))), 'dia' => $u((new DateTimeImmutable('2027-04-03 12:00', $z))->modify('+1 day'))]), "\n";
