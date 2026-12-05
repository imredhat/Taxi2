<?php
namespace App\Controllers;
use CodeIgniter\Exceptions\PageNotFoundException;

class PriceList extends BaseController
{
    public const PRICES=['eco'=>'اقتصادی','eco_plus'=>'نیمه اقتصادی','vip'=>'لوکس','vip_plus'=>'تشریفاتی','vip_suv'=>'شاسی بلند'];
    public function index()
    {
        $data=json_decode(file_get_contents(APPPATH.'Database/Seeds/data/price-list.json'),true,512,JSON_THROW_ON_ERROR);
        return $this->response->setHeader('Cache-Control','no-store')->setJSON(['title'=>$data['title'],'date'=>$data['date'],'currency'=>$data['currency'],'note'=>$data['note'],'classes'=>self::PRICES,'rows'=>db_connect()->table('price_list')->orderBy('id')->get()->getResultArray()]);
    }
    public function admin()
    {
        helper('form');
        return view('cms/price-list',['title'=>'لیست قیمت سرویس‌های بین شهری','activeGroup'=>'price-list','rows'=>db_connect()->table('price_list')->orderBy('id')->get()->getResultArray(),'prices'=>self::PRICES,'dataTable'=>true]);
    }
    public function edit(int $id)
    {
        helper('form');
        $row=db_connect()->table('price_list')->where('id',$id)->get()->getRowArray();
        if (!$row) throw PageNotFoundException::forPageNotFound();
        return view('cms/price-list-edit',['title'=>'ویرایش تعرفه '.$row['destination'],'activeGroup'=>'price-list','row'=>$row,'prices'=>self::PRICES]);
    }
    public function save(int $id)
    {
        $data=[];
        foreach (['origin','province','destination'] as $key) {
            $value=trim((string)$this->request->getPost($key));
            if ($value==='' || mb_strlen($value)>150 || preg_match('/[<>\x00-\x1f]/u',$value)) return redirect()->back()->withInput()->with('error','نام مبدا، استان و مقصد را درست وارد کنید.');
            $data[$key]=$value;
        }
        foreach (array_merge(['distance_km'],array_keys(self::PRICES)) as $key) {
            $value=strtr((string)$this->request->getPost($key),array_combine(preg_split('//u','۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',-1,PREG_SPLIT_NO_EMPTY),str_split('01234567890123456789')));
            $value=str_replace('٫','.',$value);
            $valid=$key==='distance_km' ? preg_match('/^[0-9]{1,6}(?:\.[0-9]{1,6})?$/D',$value) && (float)$value>0 && (float)$value<=100000 : preg_match('/^[0-9]{1,12}$/D',$value);
            if (!$valid) return redirect()->back()->withInput()->with('error','مسافت و مبالغ باید عدد معتبر و بدون جداکننده باشند.');
            $data[$key]=$key==='distance_km'?$value:(int)$value;
        }
        $revision=(int)$this->request->getPost('revision');
        $data['revision']=$revision+1;
        $db=db_connect();$db->table('price_list')->where(['id'=>$id,'revision'=>$revision])->update($data);
        return redirect()->to('/admin/price-list')->with($db->affectedRows()===1?'success':'error',$db->affectedRows()===1?'تعرفه به‌روزرسانی شد.':'این ردیف تغییر کرده یا حذف شده است. صفحه را تازه کنید.');
    }
    public function delete(int $id)
    {
        $db=db_connect();$db->table('price_list')->where(['id'=>$id,'revision'=>(int)$this->request->getPost('revision')])->delete();
        return redirect()->to('/admin/price-list')->with($db->affectedRows()===1?'success':'error',$db->affectedRows()===1?'تعرفه حذف شد.':'ردیف تغییر کرده است؛ دوباره بررسی کنید.');
    }
}
