<?php
namespace App\Controllers;

class IntercityPricingApi extends BaseController
{
    public function index()
    {
        $db = db_connect();
        $items = $db->table('intercity_pricing')
            ->select('id, origin_city, destination_city, car_class, base_fare, per_km_rate, min_fare, is_active, sort_order, created_at, updated_at')
            ->orderBy('origin_city', 'ASC')
            ->orderBy('destination_city', 'ASC')
            ->orderBy('car_class', 'ASC')
            ->get()
            ->getResultArray();
        return $this->response->setHeader('Cache-Control', 'no-store')->setJSON(['items' => $items]);
    }

    public function show($id)
    {
        $db = db_connect();
        $item = $db->table('intercity_pricing')->where('id', $id)->get()->getRowArray();
        if (!$item) {
            return $this->response->setStatusCode(404)->setJSON(['error' => 'آیتم یافت نشد.']);
        }
        return $this->response->setHeader('Cache-Control', 'no-store')->setJSON($item);
    }

    public function create()
    {
        $db = db_connect();
        $data = $this->validate([
            'id' => 'permit_empty|max_length[36]',
            'origin_city' => 'required|max_length[100]',
            'destination_city' => 'required|max_length[100]',
            'car_class' => 'required|in_list[eco_city,eco_intercity,eco_plus,vip,vip_plus,suv,van]',
            'base_fare' => 'permit_empty|integer|greater_than_equal_to[0]',
            'per_km_rate' => 'permit_empty|integer|greater_than_equal_to[0]',
            'min_fare' => 'permit_empty|integer|greater_than_equal_to[0]',
            'is_active' => 'permit_empty|in_list[0,1]',
        ]);
        if (!$data) {
            return $this->response->setStatusCode(422)->setJSON(['error' => $this->validator->getErrors()]);
        }
        $data['id'] = $data['id'] ?? bin2hex(random_bytes(16));
        $data['created_at'] = date('Y-m-d H:i:s');
        $data['updated_at'] = date('Y-m-d H:i:s');
        $db->table('intercity_pricing')->insert($data);
        $item = $db->table('intercity_pricing')->where('id', $data['id'])->get()->getRowArray();
        return $this->response->setStatusCode(201)->setHeader('Cache-Control', 'no-store')->setJSON($item);
    }

    public function update($id)
    {
        $db = db_connect();
        $existing = $db->table('intercity_pricing')->where('id', $id)->get()->getRowArray();
        if (!$existing) {
            return $this->response->setStatusCode(404)->setJSON(['error' => 'آیتم یافت نشد.']);
        }
        $data = $this->validate([
            'origin_city' => 'permit_empty|max_length[100]',
            'destination_city' => 'permit_empty|max_length[100]',
            'car_class' => 'permit_empty|in_list[eco_city,eco_intercity,eco_plus,vip,vip_plus,suv,van]',
            'base_fare' => 'permit_empty|integer|greater_than_equal_to[0]',
            'per_km_rate' => 'permit_empty|integer|greater_than_equal_to[0]',
            'min_fare' => 'permit_empty|integer|greater_than_equal_to[0]',
            'is_active' => 'permit_empty|in_list[0,1]',
        ]);
        if (!$data) {
            return $this->response->setStatusCode(422)->setJSON(['error' => $this->validator->getErrors()]);
        }
        $data['updated_at'] = date('Y-m-d H:i:s');
        $db->table('intercity_pricing')->where('id', $id)->update($data);
        $item = $db->table('intercity_pricing')->where('id', $id)->get()->getRowArray();
        return $this->response->setHeader('Cache-Control', 'no-store')->setJSON($item);
    }

    public function delete($id)
    {
        $db = db_connect();
        $existing = $db->table('intercity_pricing')->where('id', $id)->get()->getRowArray();
        if (!$existing) {
            return $this->response->setStatusCode(404)->setJSON(['error' => 'آیتم یافت نشد.']);
        }
        $db->table('intercity_pricing')->where('id', $id)->delete();
        return $this->response->setStatusCode(204);
    }
}