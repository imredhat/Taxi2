<?php
namespace App\Filters;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
class AdminSession implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        $session = session();
        if (!$session->get('admin_id') || time() - (int)$session->get('last_active') > 3600 || !db_connect()->table('cms_admins')->where(['id'=>$session->get('admin_id'),'active'=>1])->countAllResults()) {
            $session->destroy(); return redirect()->to('/admin/login');
        }
        $session->set('last_active', time());
    }
    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null) { $response->setHeader('Cache-Control','no-store')->setHeader('X-Robots-Tag','noindex, nofollow'); }
}
