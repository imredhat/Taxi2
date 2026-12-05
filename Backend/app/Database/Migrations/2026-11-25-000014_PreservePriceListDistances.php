<?php
namespace App\Database\Migrations;
use CodeIgniter\Database\Migration;

class PreservePriceListDistances extends Migration
{
    public function up()
    {
        $this->forge->modifyColumn('price_list',['distance_km'=>['type'=>'DECIMAL','constraint'=>'12,6','unsigned'=>true]]);
        $source=json_decode(file_get_contents(APPPATH.'Database/Seeds/data/price-list.json'),true,512,JSON_THROW_ON_ERROR);
        foreach ($source['rows'] as $row) {
            // Restore imported decimals only; preserve any subsequent admin edits.
            if ($row['distance_km'] != (int)$row['distance_km']) $this->db->table('price_list')->where(['source_row'=>$row['source_row'],'origin'=>$row['origin'],'destination'=>$row['destination'],'revision'=>1])->update(['distance_km'=>$row['distance_km']]);
        }
    }
    public function down() { /* Keep decimal precision to avoid losing entered distances. */ }
}
