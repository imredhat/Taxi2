<?php
namespace App\Controllers;
class AdminAuth extends BaseController
{
    public function login() { helper('form'); return view('cms/login'); }
    public function authenticate()
    {
        $email = strtolower(trim((string)$this->request->getPost('email')));
        $password = (string)$this->request->getPost('password');
        $throttler = service('throttler');
        if (!$throttler->check('cms-login-ip-'.hash('sha256',$this->request->getIPAddress()), 15, 900) || !$throttler->check('cms-login-email-'.hash('sha256',$email), 8, 900)) return $this->response->setStatusCode(429)->setBody('تلاش بیش از حد؛ ۱۵ دقیقه دیگر دوباره امتحان کنید.');
        $admin = strlen($email) <= 190 ? db_connect()->table('cms_admins')->where(['email'=>$email,'active'=>1])->get()->getRowArray() : null;
        $hash = $admin['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
        if (!password_verify($password, $hash) || !$admin) return redirect()->to('/admin/login')->with('error','اطلاعات ورود صحیح نیست.');
        session()->regenerate(true); session()->set(['admin_id'=>(int)$admin['id'],'admin_email'=>$admin['email'],'last_active'=>time()]);
        return redirect()->to('/admin');
    }
    public function logout() { session()->destroy(); return redirect()->to('/admin/login'); }
    public function password()
    {
        $admin = db_connect()->table('cms_admins')->where('id',session('admin_id'))->get()->getRowArray();
        $new = (string)$this->request->getPost('new_password');
        if (!$admin || !password_verify((string)$this->request->getPost('current_password'),$admin['password_hash']) || mb_strlen($new)<12 || strlen($new)>72) return redirect()->to('/admin/account')->with('error','رمز فعلی را بررسی کنید؛ رمز جدید حداقل ۱۲ نویسه و حداکثر ۷۲ بایت باشد.');
        db_connect()->table('cms_admins')->where('id',$admin['id'])->update(['password_hash'=>password_hash($new,PASSWORD_DEFAULT)]);
        session()->regenerate(true); return redirect()->to('/admin/account')->with('success','رمز عبور تغییر کرد.');
    }
}
