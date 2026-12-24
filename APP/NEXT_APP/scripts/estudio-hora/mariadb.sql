SET time_zone = 'America/Santiago';
SET sql_mode = '';
CREATE TEMPORARY TABLE prueba.t (n INT, m TIMESTAMP NULL);
INSERT IGNORE INTO prueba.t VALUES (1, '2027-04-03 23:30'), (2, '2027-09-05 00:30');
SELECT CONCAT('{"quien":"MariaDB","repetida":"', (SELECT DATE_FORMAT(CONVERT_TZ(m, 'America/Santiago', 'UTC'), '%Y-%m-%dT%H:%iZ') FROM prueba.t WHERE n = 1),
  '","inexistente":"', (SELECT DATE_FORMAT(CONVERT_TZ(m, 'America/Santiago', 'UTC'), '%Y-%m-%dT%H:%iZ') FROM prueba.t WHERE n = 2),
  '","hora":"', DATE_FORMAT(CONVERT_TZ('2027-04-03 23:30' + INTERVAL 1 HOUR, 'America/Santiago', 'UTC'), '%Y-%m-%dT%H:%iZ'), '"}');
SET sql_mode = DEFAULT;
INSERT INTO prueba.t VALUES (3, '2027-09-05 00:30');
