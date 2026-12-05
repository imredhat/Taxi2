<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;
class CreateIntercityPricing extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id' => ['type' => 'CHAR', 'constraint' => 36],
            'origin_city' => ['type' => 'VARCHAR', 'constraint' => 100],
            'destination_city' => ['type' => 'VARCHAR', 'constraint' => 100],
            'car_class' => ['type' => 'VARCHAR', 'constraint' => 30],
            'base_fare' => ['type' => 'BIGINT', 'unsigned' => true],
            'per_km_rate' => ['type' => 'BIGINT', 'unsigned' => true],
            'min_fare' => ['type' => 'BIGINT', 'unsigned' => true],
            'is_active' => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'created_at' => ['type' => 'DATETIME'],
            'updated_at' => ['type' => 'DATETIME'],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addIndex(['origin_city', 'destination_city', 'car_class']);
        $this->forge->createTable('intercity_pricing');

        // Insert data from SQL dump
        $data = [
            ['id' => '005c525b-b4f0-4ec4-84d2-468fc4ef9408', 'origin_city' => 'Tehran', 'destination_city' => 'Tabriz', 'car_class' => 'eco_intercity', 'base_fare' => 600000, 'per_km_rate' => 50000, 'min_fare' => 700000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '12ad4ce4-7925-4841-bee3-5ed0a336a42f', 'origin_city' => 'Isfahan', 'destination_city' => 'Tabriz', 'car_class' => 'eco_intercity', 'base_fare' => 500000, 'per_km_rate' => 45000, 'min_fare' => 600000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '2e1de295-04f5-428f-aba5-8ab796db7abd', 'origin_city' => 'تهران', 'destination_city' => 'رشت', 'car_class' => 'eco_intercity', 'base_fare' => 300000, 'per_km_rate' => 40000, 'min_fare' => 350000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 09:30:12'],
            ['id' => '3a95431f-bfe5-4e90-89ff-c22a0bedfe20', 'origin_city' => 'Tehran', 'destination_city' => 'Mashhad', 'car_class' => 'eco_intercity', 'base_fare' => 800000, 'per_km_rate' => 65000, 'min_fare' => 950000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '432752c9-ea6c-4aa7-8eb4-ec23beefac55', 'origin_city' => 'Tehran', 'destination_city' => 'Isfahan', 'car_class' => 'vip', 'base_fare' => 1200000, 'per_km_rate' => 120000, 'min_fare' => 1400000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '4c2a316a-b2ac-4217-9701-2df824c52656', 'origin_city' => 'Isfahan', 'destination_city' => 'Shiraz', 'car_class' => 'eco_intercity', 'base_fare' => 400000, 'per_km_rate' => 50000, 'min_fare' => 500000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '595d52be-c961-4606-a4fd-ec0f0b924f89', 'origin_city' => 'Tehran', 'destination_city' => 'Mashhad', 'car_class' => 'vip', 'base_fare' => 1800000, 'per_km_rate' => 140000, 'min_fare' => 2000000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '6b32c5c4-75c5-47a4-8031-8b764ee257bd', 'origin_city' => 'Isfahan', 'destination_city' => 'Shiraz', 'car_class' => 'eco_plus', 'base_fare' => 650000, 'per_km_rate' => 70000, 'min_fare' => 750000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => '72430278-dba3-40ce-977b-fc24fc9e0a15', 'origin_city' => 'Tehran', 'destination_city' => 'Shiraz', 'car_class' => 'eco_intercity', 'base_fare' => 700000, 'per_km_rate' => 60000, 'min_fare' => 800000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'aa2584a5-e1d0-477d-99dc-611aa8ff7a08', 'origin_city' => 'Tehran', 'destination_city' => 'Isfahan', 'car_class' => 'eco_intercity', 'base_fare' => 500000, 'per_km_rate' => 55000, 'min_fare' => 600000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'aa9eab74-534b-42b3-bd43-fde95fe7a8a9', 'origin_city' => 'Tehran', 'destination_city' => 'Mashhad', 'car_class' => 'eco_plus', 'base_fare' => 1200000, 'per_km_rate' => 95000, 'min_fare' => 1400000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'b92395d7-3e44-42a2-9ae1-2c735123c0d5', 'origin_city' => 'Tehran', 'destination_city' => 'Shiraz', 'car_class' => 'eco_plus', 'base_fare' => 1000000, 'per_km_rate' => 90000, 'min_fare' => 1200000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'ba156a1b-1285-46ec-ae3f-89993c1f14da', 'origin_city' => 'Tehran', 'destination_city' => 'Tabriz', 'car_class' => 'eco_plus', 'base_fare' => 900000, 'per_km_rate' => 75000, 'min_fare' => 1000000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'bd54c0d1-be20-43e7-8954-55e268ae5888', 'origin_city' => 'Tehran', 'destination_city' => 'Isfahan', 'car_class' => 'eco_plus', 'base_fare' => 800000, 'per_km_rate' => 80000, 'min_fare' => 900000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 08:58:08'],
            ['id' => 'e310f276-8fea-493c-9770-89561bb521da', 'origin_city' => 'شیراز', 'destination_city' => 'مشهد', 'car_class' => 'eco_intercity', 'base_fare' => 900000, 'per_km_rate' => 70000, 'min_fare' => 1050000, 'is_active' => 1, 'created_at' => '2026-07-11 08:58:08', 'updated_at' => '2026-07-11 09:30:21'],
        ];
        $this->db->table('intercity_pricing')->insertBatch($data);
    }
    public function down()
    {
        $this->forge->dropTable('intercity_pricing');
    }
}