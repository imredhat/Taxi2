<?php
namespace App\Controllers;
use App\Libraries\ContentStore;
class ContentApi extends BaseController
{
    public function routes()
    {
        return $this->response->setHeader('Cache-Control','no-store')->setJSON(['routes'=>(new ContentStore())->publicRoutes()]);
    }
    public function site()
    {
        $documents = (new ContentStore())->documents();
        foreach ($documents as &$document) if ($document['kind']==='post') unset($document['content']['html']);
        unset($document);
        return $this->response->setHeader('Cache-Control','no-store')->setJSON(['documents'=>$documents,'terms'=>(new \App\Libraries\BlogTaxonomy())->all()]);
    }
    public function show(string $slug)
    {
        $row = db_connect()->table('cms_documents')->where(['slug'=>$slug,'published'=>1])->get()->getRowArray();
        $terms=$row&&$row['kind']==='post'?((new \App\Libraries\BlogTaxonomy())->forDocuments()[$row['id']]??[]):[];
        $doc = $row ? ['title'=>$row['title'],'kind'=>$row['kind'],'revision'=>(int)$row['revision'],'content'=>(new ContentStore())->publicContent(json_decode($row['content'],true,64,JSON_THROW_ON_ERROR),$row,$terms)] : null;
        return $doc ? $this->response->setHeader('Cache-Control','no-store')->setJSON($doc) : $this->response->setStatusCode(404)->setJSON(['error'=>'محتوا پیدا نشد.']);
    }
}
